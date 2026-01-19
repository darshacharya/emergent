from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException, Form
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone
import pandas as pd
import io
import json
from emergentintegrations.llm.chat import LlmChat, UserMessage
import asyncio
from sqlalchemy import create_engine, text
from sqlalchemy.ext.asyncio import create_async_engine
import aiosqlite
import aiomysql
import asyncpg

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

class DataSource(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    type: str
    connection_string: Optional[str] = None
    file_path: Optional[str] = None
    file_size: Optional[int] = None
    columns: Optional[List[str]] = None
    row_count: Optional[int] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DataSourceCreate(BaseModel):
    name: str
    type: str
    connection_string: Optional[str] = None

class ChatMessage(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    datasource_id: str
    role: str
    content: str
    result_type: Optional[str] = None
    result_data: Optional[Dict[str, Any]] = None
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ChatRequest(BaseModel):
    datasource_id: str
    message: str

class ConnectionTestRequest(BaseModel):
    type: str
    connection_string: str

@api_router.get("/")
async def root():
    return {"message": "DataViz Dialogue API"}

@api_router.post("/datasources/test-connection")
async def test_connection(request: ConnectionTestRequest):
    try:
        if request.type == "postgresql":
            conn = await asyncpg.connect(request.connection_string)
            await conn.close()
            return {"success": True, "message": "PostgreSQL connection successful"}
        elif request.type == "mysql":
            conn = await aiomysql.connect(host=request.connection_string.split('/')[2].split(':')[0],
                                          user='root', password='', db='test')
            conn.close()
            return {"success": True, "message": "MySQL connection successful"}
        elif request.type == "sqlite":
            async with aiosqlite.connect(request.connection_string) as conn:
                await conn.execute("SELECT 1")
            return {"success": True, "message": "SQLite connection successful"}
        elif request.type == "mongodb":
            mongo_client = AsyncIOMotorClient(request.connection_string)
            await mongo_client.server_info()
            mongo_client.close()
            return {"success": True, "message": "MongoDB connection successful"}
        else:
            raise HTTPException(status_code=400, detail="Unsupported database type")
    except Exception as e:
        return {"success": False, "message": f"Connection failed: {str(e)}"}

@api_router.post("/datasources/upload")
async def upload_file(file: UploadFile = File(...), name: str = Form(...)):
    try:
        contents = await file.read()
        file_size = len(contents)
        
        if file_size > 200 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="File size exceeds 200MB limit")
        
        if file.filename.endswith('.csv'):
            df = pd.read_csv(io.BytesIO(contents))
        elif file.filename.endswith('.xlsx'):
            df = pd.read_excel(io.BytesIO(contents))
        else:
            raise HTTPException(status_code=400, detail="Unsupported file format")
        
        datasource_id = str(uuid.uuid4())
        file_path = f"/tmp/{datasource_id}_{file.filename}"
        
        with open(file_path, 'wb') as f:
            f.write(contents)
        
        datasource = DataSource(
            id=datasource_id,
            name=name,
            type="csv" if file.filename.endswith('.csv') else "xlsx",
            file_path=file_path,
            file_size=file_size,
            columns=df.columns.tolist(),
            row_count=len(df)
        )
        
        doc = datasource.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        await db.datasources.insert_one(doc)
        
        return datasource
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")

@api_router.post("/datasources")
async def create_datasource(datasource: DataSourceCreate):
    ds = DataSource(
        name=datasource.name,
        type=datasource.type,
        connection_string=datasource.connection_string
    )
    
    doc = ds.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.datasources.insert_one(doc)
    
    return ds

@api_router.get("/datasources", response_model=List[DataSource])
async def get_datasources():
    datasources = await db.datasources.find({}, {"_id": 0}).to_list(1000)
    for ds in datasources:
        if isinstance(ds['created_at'], str):
            ds['created_at'] = datetime.fromisoformat(ds['created_at'])
    return datasources

@api_router.delete("/datasources/{datasource_id}")
async def delete_datasource(datasource_id: str):
    result = await db.datasources.delete_one({"id": datasource_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Data source not found")
    return {"message": "Data source deleted"}

@api_router.get("/datasources/{datasource_id}/preview")
async def preview_data(datasource_id: str, limit: int = 100):
    datasource = await db.datasources.find_one({"id": datasource_id}, {"_id": 0})
    if not datasource:
        raise HTTPException(status_code=404, detail="Data source not found")
    
    try:
        if datasource['type'] in ['csv', 'xlsx']:
            df = pd.read_csv(datasource['file_path']) if datasource['type'] == 'csv' else pd.read_excel(datasource['file_path'])
            preview_df = df.head(limit)
            return {
                "columns": df.columns.tolist(),
                "data": preview_df.to_dict('records'),
                "total_rows": len(df)
            }
        else:
            return {"message": "Preview not available for database connections"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Preview failed: {str(e)}")

async def execute_query_on_datasource(datasource: dict, query: str) -> pd.DataFrame:
    if datasource['type'] in ['csv', 'xlsx']:
        df = pd.read_csv(datasource['file_path']) if datasource['type'] == 'csv' else pd.read_excel(datasource['file_path'])
        return df
    elif datasource['type'] == 'postgresql':
        conn = await asyncpg.connect(datasource['connection_string'])
        try:
            rows = await conn.fetch(query)
            df = pd.DataFrame([dict(row) for row in rows])
            return df
        finally:
            await conn.close()
    elif datasource['type'] == 'sqlite':
        async with aiosqlite.connect(datasource['connection_string']) as conn:
            cursor = await conn.execute(query)
            rows = await cursor.fetchall()
            columns = [description[0] for description in cursor.description]
            df = pd.DataFrame(rows, columns=columns)
            return df
    else:
        raise Exception(f"Query execution not supported for {datasource['type']}")

@api_router.post("/chat")
async def chat(request: ChatRequest):
    datasource = await db.datasources.find_one({"id": request.datasource_id}, {"_id": 0})
    if not datasource:
        raise HTTPException(status_code=404, detail="Data source not found")
    
    try:
        df = await execute_query_on_datasource(datasource, "SELECT * FROM data LIMIT 1000" if datasource['type'] not in ['csv', 'xlsx'] else "")
        
        data_summary = f"""
Data Source: {datasource['name']}
Type: {datasource['type']}
Columns: {', '.join(df.columns.tolist())}
Row Count: {len(df)}
First few rows:
{df.head(5).to_string()}

User Question: {request.message}

Provide a helpful analysis. If the question requires specific data visualization, respond in this JSON format:
{{
  "type": "chart",
  "chart_type": "bar|line|pie|table",
  "data": {{...}},
  "answer": "text explanation"
}}

Otherwise, provide a clear text answer.
"""
        
        chat_client = LlmChat(
            api_key=os.environ['EMERGENT_LLM_KEY'],
            session_id=request.datasource_id,
            system_message="You are a data analysis assistant. Analyze data and provide insights."
        ).with_model("gemini", "gemini-3-flash-preview")
        
        user_message = UserMessage(text=data_summary)
        response = await chat_client.send_message(user_message)
        
        result_type = "text"
        result_data = None
        
        try:
            if response.strip().startswith('{'):
                parsed = json.loads(response)
                if parsed.get('type') == 'chart':
                    result_type = 'chart'
                    result_data = parsed
                    response = parsed.get('answer', response)
        except:
            pass
        
        user_msg = ChatMessage(
            datasource_id=request.datasource_id,
            role="user",
            content=request.message
        )
        
        assistant_msg = ChatMessage(
            datasource_id=request.datasource_id,
            role="assistant",
            content=response,
            result_type=result_type,
            result_data=result_data
        )
        
        user_doc = user_msg.model_dump()
        user_doc['timestamp'] = user_doc['timestamp'].isoformat()
        await db.chat_messages.insert_one(user_doc)
        
        assistant_doc = assistant_msg.model_dump()
        assistant_doc['timestamp'] = assistant_doc['timestamp'].isoformat()
        await db.chat_messages.insert_one(assistant_doc)
        
        return assistant_msg
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Chat failed: {str(e)}")

@api_router.get("/chat/history/{datasource_id}", response_model=List[ChatMessage])
async def get_chat_history(datasource_id: str):
    messages = await db.chat_messages.find(
        {"datasource_id": datasource_id},
        {"_id": 0}
    ).sort("timestamp", 1).to_list(1000)
    
    for msg in messages:
        if isinstance(msg['timestamp'], str):
            msg['timestamp'] = datetime.fromisoformat(msg['timestamp'])
    
    return messages

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()