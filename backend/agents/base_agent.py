from abc import ABC, abstractmethod
from typing import Any, Dict

class BaseAgent(ABC):
    """
    Abstract base class for all agents in the StudyMind system.
    """
    def __init__(self, name: str):
        self.name = name

    @abstractmethod
    async def process(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Main processing method for the agent.
        :param data: Input data dictionary
        :return: Output data dictionary
        """
        pass
