import os
import asyncio
from langchain_huggingface import HuggingFaceEmbeddings, HuggingFacePipeline
from transformers import pipeline, AutoModelForSeq2SeqLM, AutoTokenizer
from dotenv import load_dotenv
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import BaseMessage
from typing import List, Union, Any

load_dotenv(override=True)
os.environ["TORCH_FORCE_WEIGHTS_ONLY_LOAD"] = "0"

_llm_instance = None
_embeddings_instance = None
_summarizer_instance = None
_gemini_instance = None
_current_gemini_key = None

def get_gemini_llm(model: str = "gemini-2.5-flash", temperature: float = 0.7, max_retries: int = 3):
    """
    Returns a Google Gemini LLM instance.
    """
    global _gemini_instance, _current_gemini_key
    
    # Reload environment variables to catch runtime updates to .env
    load_dotenv(override=True)
    
    api_key = os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY")
    if not api_key:
        print("[Gemini] Neither GOOGLE_API_KEY nor GEMINI_API_KEY found.")
        return None
        
    # Re-initialize the LLM if the API key in the environment has changed compared to our cached one
    if _gemini_instance is None or _current_gemini_key != api_key:
        print(f"[LLM] Loading Gemini model: {model} with updated API key...")
        try:
            # max_retries in LangChain uses tenacity internally
            _gemini_instance = ChatGoogleGenerativeAI(
                model=model, 
                temperature=temperature, 
                google_api_key=api_key, 
                max_retries=max_retries
            )
            _current_gemini_key = api_key
        except Exception as e:
            print(f"Error loading Gemini LLM: {e}")
            raise e
            
    return _gemini_instance

async def safe_gemini_invoke(runnable: Any, input_data: Any, retries: int = 3, delay: int = 5):
    """
    Safely invokes a Runnable (LLM or Chain) with explicit backoff for 429 errors.
    """
    for attempt in range(retries):
        try:
            return await runnable.ainvoke(input_data)
        except Exception as e:
            error_str = str(e).lower()
            if "429" in error_str or "quota" in error_str or "resource_exhausted" in error_str:
                if attempt < retries - 1:
                    wait_time = delay * (attempt + 1)
                    print(f"[Gemini] Quota limit hit. Retrying in {wait_time}s... (Attempt {attempt+1}/{retries})")
                    await asyncio.sleep(wait_time)
                else:
                    print("[Gemini] Max retries exceeded.")
                    raise e
            else:
                raise e

def get_llm(model_name: str = "google/flan-t5-base", temperature: float = 0.5):
    """
    Returns a local LLM using HuggingFacePipeline.
    """
    global _llm_instance
    
    if _llm_instance is None:
        print(f"[LLM] Loading local model: {model_name}...")
        try:
            tokenizer = AutoTokenizer.from_pretrained(model_name)
            model = AutoModelForSeq2SeqLM.from_pretrained(model_name, weights_only=False)
            
            pipe = pipeline(
                "text2text-generation",
                model=model,
                tokenizer=tokenizer,
                max_length=512,
                model_kwargs={"temperature": temperature},
                framework="pt"
            )
            _llm_instance = HuggingFacePipeline(pipeline=pipe)
        except Exception as e:
            print(f"Error loading LLM: {e}")
            raise e
        
    return _llm_instance

def get_summarizer():
    global _summarizer_instance
    model_name = "sshleifer/distilbart-cnn-12-6"

    if _summarizer_instance is None:
        print(f"[Summarizer] Loading local model: {model_name}...")
        try:
            tokenizer = AutoTokenizer.from_pretrained(model_name)
            model = AutoModelForSeq2SeqLM.from_pretrained(model_name, weights_only=False)
            
            _summarizer_instance = pipeline(
                "summarization", 
                model=model, 
                tokenizer=tokenizer,
                framework="pt"
            )
        except Exception as e:
            print(f"Error loading Summarizer: {e}")
            raise e
    
    return _summarizer_instance

def get_embeddings_model():
    global _embeddings_instance
    model_name = "sentence-transformers/all-MiniLM-L6-v2"
    
    if _embeddings_instance is None:
        print(f"[Embeddings] Loading local model: {model_name}...")
        _embeddings_instance = HuggingFaceEmbeddings(
            model_name=model_name
        )
        
    return _embeddings_instance
