from agents.base_agent import BaseAgent
from agents.ingestion import IngestionAgent
from agents.compression import CompressionAgent
from agents.embedding import EmbeddingAgent
from agents.search import SearchAgent
from agents.memory import MemoryAgent
from agents.quiz import QuizAgent
from agents.planner import PlannerAgent
from agents.focus import FocusAgent
from agents.doubt import DoubtAgent
from agents.recommendation import RecommendationAgent
from typing import Dict, Any

class OrchestratorAgent(BaseAgent):
    def __init__(self):
        super().__init__(name="OrchestratorAgent")
        self.agents = {
            "ingestion": IngestionAgent(),
            "compression": CompressionAgent(),
            "embedding": EmbeddingAgent(),
            "search": SearchAgent(),
            "memory": MemoryAgent(),
            "quiz": QuizAgent(),
            "planner": PlannerAgent(),
            "focus": FocusAgent(),
            "doubt": DoubtAgent(),
            "recommendation": RecommendationAgent(),
        }

    async def process(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Routes the task to the appropriate agent based on 'task_type'.
        :param data: {'task_type': str, 'payload': dict}
        :return: Result from the sub-agent
        """
        task_type = data.get("task_type")
        payload = data.get("payload", {})

        agent = self.agents.get(task_type)
        if not agent:
            return {"status": "error", "message": f"Unknown task type: {task_type}"}

        print(f"[Orchestrator] Routing task '{task_type}' to {agent.name}")
        try:
            return await agent.process(payload)
        except StopIteration:
             return {"status": "error", "message": f"StopIteration caught in {agent.name}"}
        except Exception as e:
             return {"status": "error", "message": f"Error in {agent.name}: {str(e)}"}
