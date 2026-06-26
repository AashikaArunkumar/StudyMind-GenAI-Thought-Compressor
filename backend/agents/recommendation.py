from agents.base_agent import BaseAgent
from database.mongo import get_database
from typing import Dict, Any, List
from datetime import datetime, timedelta
from bson import ObjectId
from utils.llm import get_gemini_llm
from langchain_core.prompts import PromptTemplate
from langchain_core.output_parsers import StrOutputParser
import json

class RecommendationAgent(BaseAgent):
    def __init__(self):
        super().__init__(name="RecommendationAgent")
        self.llm = get_gemini_llm()

    async def process(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Generate personalized study recommendations based on:
        - Quiz performance
        - Note activity
        - Study patterns
        """
        user_id = data.get('user_id')
        
        if not user_id:
            return {"status": "error", "message": "user_id is required"}
        
        try:
            print(f"[RecommendationAgent] Generating recommendations for user: {user_id}")
            recommendations = await self.generate_recommendations(user_id)
            print(f"[RecommendationAgent] Successfully generated {len(recommendations)} recommendations")
            return {
                "status": "success",
                "recommendations": recommendations
            }
        except Exception as e:
            print(f"[RecommendationAgent] ERROR generating recommendations: {str(e)}")
            import traceback
            traceback.print_exc()
            return {"status": "error", "message": f"Agent error: {str(e)}"}

    async def generate_recommendations(self, user_id: str) -> List[Dict[str, Any]]:
        """
        Generate recommendations based on MongoDB data
        """
        db = await get_database()
        recommendations = []

        # Execute all analysis tasks in parallel
        import asyncio
        tasks = [
            self._analyze_quiz_performance(db, user_id),
            self._analyze_note_activity(db, user_id),
            self._analyze_new_notes(db, user_id)
        ]
        
        results = await asyncio.gather(*tasks, return_exceptions=True)
        
        # Process results
        for res in results:
            if isinstance(res, list):
                recommendations.extend(res)
            elif isinstance(res, Exception):
                print(f"[RecommendationAgent] Error in analysis task: {res}")
                import traceback
                traceback.print_exc()

        # 4. Final Data Synthesis
        # If no recommendations were generated from quizzes or notes, we return an empty list
        # instead of a hardcoded "Upload Note" prompt. The frontend will handle the empty state.
        
        # Sort by priority: high -> medium -> low
        priority_order = {"high": 0, "medium": 1, "low": 2}
        recommendations.sort(key=lambda x: priority_order.get(x["priority"], 3))

        return recommendations

    async def _analyze_quiz_performance(self, db, user_id: str) -> List[Dict[str, Any]]:
        """
        Analyze quiz results to find weak areas
        """
        recommendations = []
        
        # Get recent quiz results
        cursor = db.quiz_results.find({"user_id": user_id}).sort("taken_at", -1).limit(20)
        quiz_results = []
        async for result in cursor:
            quiz_results.append(result)

        if not quiz_results:
            return recommendations

        # Group by quiz_id and calculate performance
        topic_performance = {}
        for result in quiz_results:
            percentage = result.get("percentage", 0)
            quiz_id = result.get("quiz_id", "Unknown")
            
            # Try to extract topic from quiz data or use quiz_id
            topic = self._extract_topic_from_quiz(result)
            
            if topic not in topic_performance:
                topic_performance[topic] = []
            topic_performance[topic].append(percentage)

        # Generate recommendations for low-performing topics using LLM
        for topic, scores in topic_performance.items():
            if len(recommendations) >= 3:
                break
            avg_score = sum(scores) / len(scores)
            
            if avg_score < 70: # Analyze anything below 70%
                prompt = PromptTemplate.from_template("""
                Analyze the study performance for topic: {topic}
                Average Score: {avg_score}%
                
                Generate a study recommendation in JSON format with keys:
                "title" (e.g., Revisit Topic, Practice Topic),
                "description" (Specific advice),
                "note" (A short micro-insight about the performance),
                "action" (Review Now, Practice, etc),
                "priority" (high if score < 40, medium if score < 70),
                "topic" (The specific concept name)
                
                Ensure the response is ONLY valid JSON.
                """)
                
                chain = prompt | self.llm | StrOutputParser()
                from utils.llm import safe_gemini_invoke
                import asyncio
                
                try:
                    res = await safe_gemini_invoke(chain, {"topic": topic, "avg_score": int(avg_score)})
                    await asyncio.sleep(0.5)
                except Exception as e:
                    res = e
                

            
            if isinstance(res, Exception):
                print(f"[RecommendationAgent] LLM Analysis error for {topic}: {res}")
                recommendations.append({
                    "title": f"Revisit {topic}",
                    "subject": self._extract_subject(topic),
                    "description": f"Improve your understanding of {topic}.",
                    "note": f"Current average: {int(avg_score)}%",
                    "action": "Review Now",
                    "priority": "high" if avg_score < 40 else "medium"
                })
                continue

            try:
                # Improved JSON cleaning
                res_str = res.strip()
                if "```json" in res_str:
                    res_str = res_str.split("```json")[1].split("```")[0].strip()
                elif "```" in res_str:
                    res_str = res_str.split("```")[1].split("```")[0].strip()
                
                if "{" in res_str:
                    res_str = res_str[res_str.find("{"):res_str.rfind("}")+1]
                
                rec = json.loads(res_str)
                rec["subject"] = self._extract_subject(rec.get("topic", topic))
                if "topic" not in rec:
                    rec["topic"] = topic
                recommendations.append(rec)
            except Exception as e:
                print(f"[RecommendationAgent] JSON Parse error for {topic}: {e}")
                recommendations.append({
                    "title": f"Revisit {topic}",
                    "subject": self._extract_subject(topic),
                    "description": f"Improve your understanding of {topic}.",
                    "note": f"Current average: {int(avg_score)}%",
                    "action": "Review Now",
                    "priority": "high" if avg_score < 40 else "medium",
                    "topic": topic
                })

        return recommendations[:3]

    async def _analyze_note_activity(self, db, user_id: str) -> List[Dict[str, Any]]:
        """
        Find notes that haven't been accessed recently
        """
        recommendations = []
        
        # Get compressed notes
        seven_days_ago = datetime.utcnow() - timedelta(days=7)
        cursor = db.compressed_notes.find({
            "user_id": user_id,
            "created_at": {"$lt": seven_days_ago}
        }).sort("created_at", 1).limit(5)

        notes = []
        async for note in cursor:
            notes.append(note)

        for note in notes:
            if len(recommendations) >= 2:
                break
            topic, subject = self._extract_topic_and_subject(note)
            days_old = (datetime.utcnow() - note.get("created_at", datetime.utcnow())).days
            
            prompt = PromptTemplate.from_template("""
            Analyze a study note that hasn't been reviewed recently.
            Topic: {topic}
            Days since last review: {days_old}
            Content Preview: {content}
            
            Generate a study recommendation in JSON format with keys:
            "title" (e.g., Review Topic),
            "description" (advice on why to review now),
            "note" (A short micro-insight about the topic),
            "action" (Review Notes),
            "priority" (high if days > 14, medium otherwise),
            "topic" (The specific concept name)
            
            Ensure the response is ONLY valid JSON.
            """)
            
            chain = prompt | self.llm | StrOutputParser()
            content_preview = note.get("compressed_content", "")[:500]
            from utils.llm import safe_gemini_invoke
            import asyncio
            
            try:
                res = await safe_gemini_invoke(chain, {"topic": topic, "days_old": days_old, "content": content_preview})
                await asyncio.sleep(0.5)
            except Exception as e:
                res = e
                

            
            if isinstance(res, Exception):
                print(f"[RecommendationAgent] LLM Note Analysis error for {topic}: {res}")
                recommendations.append({
                    "title": f"Review {topic}",
                    "subject": subject,
                    "description": f"You haven't reviewed this topic in {days_old} days.",
                    "note": f"Regular revision helps with long-term retention",
                    "action": "Review Notes",
                    "priority": "medium"
                })
                continue

            try:
                res_str = res
                if "{" in res_str:
                    res_str = res_str[res_str.find("{"):res_str.rfind("}")+1]
                
                rec = json.loads(res_str)
                rec["subject"] = subject
                if "topic" not in rec:
                    rec["topic"] = topic
                recommendations.append(rec)
            except Exception as e:
                print(f"[RecommendationAgent] JSON Parse error for note {topic}: {e}")
                recommendations.append({
                    "title": f"Review {topic}",
                    "subject": subject,
                    "description": f"You haven't reviewed this topic in {days_old} days.",
                    "note": f"Regular revision helps with long-term retention",
                    "action": "Review Notes",
                    "priority": "medium",
                    "topic": topic
                })

        return recommendations[:2]  # Limit to top 2 old notes

    async def _analyze_new_notes(self, db, user_id: str) -> List[Dict[str, Any]]:
        """
        Find recently added notes to explore
        """
        recommendations = []
        
        # Get notes added in last 2 days
        two_days_ago = datetime.utcnow() - timedelta(days=2)
        cursor = db.compressed_notes.find({
            "user_id": user_id,
            "created_at": {"$gte": two_days_ago}
        }).sort("created_at", -1).limit(3)

        notes = []
        async for note in cursor:
            notes.append(note)

        for note in notes:
            if len(recommendations) >= 2:
                break
            topic, subject = self._extract_topic_and_subject(note)
            
            prompt = PromptTemplate.from_template("""
            Analyze a newly uploaded study note.
            Topic: {topic}
            Content Preview: {content}
            
            Generate a study recommendation in JSON format with keys:
            "title" (e.g., Explore Topic),
            "description" (advice on exploring this new material),
            "note" (A short micro-insight about the topic or its potential),
            "action" (Start Learning),
            "priority" (low),
            "topic" (The specific concept name)
            
            Ensure the response is ONLY valid JSON.
            """)
            
            chain = prompt | self.llm | StrOutputParser()
            content_preview = note.get("compressed_content", "")[:500]
            from utils.llm import safe_gemini_invoke
            import asyncio
            
            try:
                res = await safe_gemini_invoke(chain, {"topic": topic, "content": content_preview})
                await asyncio.sleep(0.5)
            except Exception as e:
                res = e
                

            
            if isinstance(res, Exception):
                print(f"[RecommendationAgent] LLM New Note Analysis error for {topic}: {res}")
                recommendations.append({
                    "title": f"Explore {topic}",
                    "subject": subject,
                    "description": f"Dive deeper into this newly added topic building on your existing knowledge.",
                    "note": f"Prerequisites complete – good time to expand your {subject.lower()} knowledge",
                    "action": "Start Learning",
                    "priority": "low"
                })
                continue

            try:
                res_str = res
                if "{" in res_str:
                    res_str = res_str[res_str.find("{"):res_str.rfind("}")+1]
                
                rec = json.loads(res_str)
                rec["subject"] = subject
                if "topic" not in rec:
                    rec["topic"] = topic
                recommendations.append(rec)
            except Exception as e:
                print(f"[RecommendationAgent] JSON Parse error for new note {topic}: {e}")
                recommendations.append({
                    "title": f"Explore {topic}",
                    "subject": subject,
                    "description": f"Dive deeper into this newly added topic building on your existing knowledge.",
                    "note": f"Prerequisites complete – good time to expand your {subject.lower()} knowledge",
                    "action": "Start Learning",
                    "priority": "low",
                    "topic": topic
                })

        return recommendations[:2]  # Limit to top 2 new notes

    def _extract_topic_from_quiz(self, quiz_result: Dict) -> str:
        """
        Extract topic name from quiz result
        """
        # If quiz result has a stored topic, use it first
        if "topic" in quiz_result and quiz_result["topic"]:
            return quiz_result["topic"]
            
        # Try to get topic from quiz metadata
        quiz_id = quiz_result.get("quiz_id", "")
        
        # Try to extract from quiz_id if it contains meaningful info
        if quiz_id and "_" in quiz_id:
            parts = quiz_id.split("_")
            if len(parts) > 1:
                # Capitalize and clean up
                topic = " ".join(parts[:-1]).title()
                return topic if topic else "General Topics"
        
        # Default fallback
        return "General Topics"

    def _extract_topic_and_subject(self, note: Dict) -> tuple[str, str]:
        """
        Extract topic and subject from note content or metadata
        """
        topic = None
        subject = None
        
        if "metadata" in note and isinstance(note["metadata"], dict):
            topic = note["metadata"].get("topic") or note["metadata"].get("title")
            subject = note["metadata"].get("subject")
            
        content = note.get("compressed_content", "")
        if content:
            import json
            try:
                clean_content = content
                if "```json" in clean_content:
                    clean_content = clean_content.split("```json")[1].split("```")[0].strip()
                elif "```" in clean_content:
                    clean_content = clean_content.split("```")[1].split("```")[0].strip()
                data = json.loads(clean_content)
                if isinstance(data, dict):
                    if not topic:
                        topic = data.get("topic")
                    if not subject:
                        subject = data.get("broad_subject")
            except Exception:
                pass

        if not topic:
            db_title = note.get("title")
            if db_title and db_title not in ["New Material", "Untitled Note"]:
                topic = db_title
            elif content:
                words = content.split()[:5]
                t = " ".join(words)
                if len(t) > 40:
                    t = t[:37] + "..."
                topic = t
                
        if not subject:
            subject = self._extract_subject(topic or "")
            
        return topic or "Study Material", subject or "General"

    def _extract_subject(self, topic: str) -> str:
        """
        Try to categorize topic into a subject
        """
        topic_lower = topic.lower()
        
        # Simple keyword matching
        if any(word in topic_lower for word in ["physics", "mechanics", "thermodynamics", "motion", "force", "energy"]):
            return "Physics"
        elif any(word in topic_lower for word in ["math", "calculus", "algebra", "integration", "derivative", "probability", "statistics", "geometry"]):
            return "Mathematics"
        elif any(word in topic_lower for word in ["biology", "cell", "dna", "calvin", "photosynthesis", "genetics", "evolution"]):
            return "Biology"
        elif any(word in topic_lower for word in ["chemistry", "organic", "reaction", "molecule", "atom", "bond"]):
            return "Chemistry"
        elif any(word in topic_lower for word in ["history", "war", "civilization", "ancient", "revolution"]):
            return "History"
        elif any(word in topic_lower for word in ["programming", "code", "python", "java", "scala", "c++", "algorithm", "data", "computer", "software", "validation", "neural", "mongo", "database", "tree", "avl", "mapreduce"]):
             return "Computer Science"
        else:
            return "General"
