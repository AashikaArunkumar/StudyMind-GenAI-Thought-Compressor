from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv
import os
import certifi

load_dotenv(override=True)

class MongoDB:
    client: AsyncIOMotorClient = None
    db_name: str = os.getenv("DB_NAME", "studymind")

    @classmethod
    def get_client(cls):
        if cls.client is None:
            mongo_uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
            if "mongodb+srv" in mongo_uri:
                # Bypass strict SSL validation for Development/Network blocked environments
                cls.client = AsyncIOMotorClient(
                    mongo_uri, 
                    tls=True,
                    tlsAllowInvalidCertificates=True,
                    tlsCAFile=certifi.where()
                )
            else:
                cls.client = AsyncIOMotorClient(mongo_uri)
        return cls.client

    @classmethod
    def get_db(cls):
        client = cls.get_client()
        return client[cls.db_name]

    @classmethod
    def close(cls):
        if cls.client:
            cls.client.close()
            cls.client = None

async def get_database():
    return MongoDB.get_db()
