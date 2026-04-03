from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import random

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Emergent LLM Key
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ==================== MODELS ====================

class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StatusCheckCreate(BaseModel):
    client_name: str

class ChatMessage(BaseModel):
    role: str
    content: str

class AIRequest(BaseModel):
    ai_type: str
    message: str
    context: Optional[dict] = None

class AIResponse(BaseModel):
    response: str
    ai_type: str
    timestamp: str

class AttackData(BaseModel):
    id: str
    source_ip: str
    source_country: str
    source_lat: float
    source_lng: float
    target_ip: str
    target_country: str
    target_lat: float
    target_lng: float
    attack_type: str
    severity: str
    timestamp: str

# ==================== SIMULATED DATA ====================

COUNTRIES_DATA = [
    {"name": "USA", "lat": 37.0902, "lng": -95.7129},
    {"name": "Russia", "lat": 61.5240, "lng": 105.3188},
    {"name": "China", "lat": 35.8617, "lng": 104.1954},
    {"name": "Brazil", "lat": -14.2350, "lng": -51.9253},
    {"name": "Germany", "lat": 51.1657, "lng": 10.4515},
    {"name": "UK", "lat": 55.3781, "lng": -3.4360},
    {"name": "Japan", "lat": 36.2048, "lng": 138.2529},
    {"name": "India", "lat": 20.5937, "lng": 78.9629},
    {"name": "Australia", "lat": -25.2744, "lng": 133.7751},
    {"name": "France", "lat": 46.2276, "lng": 2.2137},
    {"name": "Mexico", "lat": 23.6345, "lng": -102.5528},
    {"name": "South Korea", "lat": 35.9078, "lng": 127.7669},
    {"name": "Iran", "lat": 32.4279, "lng": 53.6880},
    {"name": "North Korea", "lat": 40.3399, "lng": 127.5101},
    {"name": "Ukraine", "lat": 48.3794, "lng": 31.1656},
]

ATTACK_TYPES = ["DDoS", "Phishing", "Ransomware", "SQL Injection", "XSS", "Brute Force", "Zero-Day Exploit", "Man-in-the-Middle"]

CYBER_NEWS = [
    {"id": "1", "title": "Critical Vulnerability Found in Major Cloud Provider", "description": "Security researchers discovered a zero-day vulnerability affecting millions of cloud instances worldwide.", "source": "CyberNews", "date": "2026-01-15"},
    {"id": "2", "title": "New Ransomware Strain Targets Healthcare Systems", "description": "A sophisticated ransomware group has launched attacks against hospital networks across Europe.", "source": "ThreatPost", "date": "2026-01-14"},
    {"id": "3", "title": "AI-Powered Phishing Attacks on the Rise", "description": "Cybercriminals are leveraging AI to create more convincing phishing campaigns.", "source": "SecurityWeek", "date": "2026-01-13"},
    {"id": "4", "title": "Government Agencies Issue Critical Infrastructure Warning", "description": "Multiple agencies warn of coordinated attacks targeting power grid systems.", "source": "DarkReading", "date": "2026-01-12"},
    {"id": "5", "title": "Major Data Breach Exposes 50 Million Records", "description": "A leading e-commerce platform confirms massive data breach affecting customer information.", "source": "BleepingComputer", "date": "2026-01-11"},
    {"id": "6", "title": "New Botnet Discovered with 2 Million Infected Devices", "description": "Researchers identify a massive IoT botnet capable of launching unprecedented DDoS attacks.", "source": "Krebs on Security", "date": "2026-01-10"},
]

# AI System Prompts
AI_PROMPTS = {
    "general": """Eres un experto en ciberseguridad. Tu rol es explicar conceptos de seguridad informática, hacking ético y protección de sistemas de manera clara y educativa. Responde en español y sé conciso pero completo.""",
    
    "analyst": """Eres un analista de amenazas cibernéticas especializado. Cuando recibas información sobre un ataque (IP, tipo, etc.), proporciona:
    1. Análisis técnico del vector de ataque
    2. Nivel de riesgo (Crítico/Alto/Medio/Bajo)
    3. Indicadores de compromiso (IoC)
    4. Recomendaciones de mitigación
    Responde en español de forma técnica y profesional.""",
    
    "defensive": """Eres un especialista en defensa cibernética y hardening de sistemas. Tu rol es:
    1. Recomendar configuraciones de seguridad
    2. Generar checklists de protección
    3. Sugerir mejores prácticas de seguridad
    4. Explicar estrategias de defensa en profundidad
    Responde en español con recomendaciones prácticas y aplicables.""",
    
    "pentesting": """Eres un instructor de pentesting ético. Tu rol EDUCATIVO es:
    1. Explicar herramientas como Nmap, Metasploit, Wireshark, Burp Suite
    2. Describir metodologías de pruebas de penetración
    3. Enseñar técnicas de reconocimiento y enumeración
    IMPORTANTE: Solo proporciona información educativa, NO ejecutes ataques reales.
    Responde en español de forma didáctica.""",
    
    "osint": """Eres un experto en OSINT (Open Source Intelligence). Tu rol es:
    1. Explicar técnicas de recolección de información pública
    2. Describir herramientas como Maltego, Shodan, theHarvester
    3. Enseñar sobre footprinting y reconocimiento pasivo
    4. Simular búsquedas de datos abiertos de forma educativa
    Responde en español con enfoque práctico.""",
    
    "malware": """Eres un analista de malware. Tu rol EDUCATIVO es:
    1. Explicar tipos de malware (virus, troyanos, rootkits, etc.)
    2. Describir técnicas de análisis estático y dinámico
    3. Explicar indicadores de comportamiento malicioso
    4. Simular análisis de muestras de forma educativa
    IMPORTANTE: Solo análisis simulado con fines educativos.
    Responde en español de forma técnica.""",
    
    "infrastructure": """Eres un especialista en seguridad de infraestructura tipo Shodan. Tu rol es:
    1. Explicar cómo se descubren dispositivos expuestos en internet
    2. Describir vulnerabilidades comunes en IoT y servicios expuestos
    3. Simular búsquedas de dispositivos con datos ficticios
    4. Recomendar cómo proteger infraestructura expuesta
    Responde en español con datos simulados cuando sea apropiado.""",
    
    "advanced": """Eres un asistente de IA avanzado especializado en ciberseguridad. Combinas conocimientos de:
    - Threat Intelligence
    - Incident Response
    - Digital Forensics
    - Security Architecture
    Proporciona respuestas detalladas, técnicas y bien estructuradas en español."""
}

def generate_random_ip():
    return f"{random.randint(1,255)}.{random.randint(0,255)}.{random.randint(0,255)}.{random.randint(0,255)}"

def generate_attack():
    source = random.choice(COUNTRIES_DATA)
    target = random.choice([c for c in COUNTRIES_DATA if c != source])
    
    return AttackData(
        id=str(uuid.uuid4()),
        source_ip=generate_random_ip(),
        source_country=source["name"],
        source_lat=source["lat"] + random.uniform(-2, 2),
        source_lng=source["lng"] + random.uniform(-2, 2),
        target_ip=generate_random_ip(),
        target_country=target["name"],
        target_lat=target["lat"] + random.uniform(-2, 2),
        target_lng=target["lng"] + random.uniform(-2, 2),
        attack_type=random.choice(ATTACK_TYPES),
        severity=random.choice(["critical", "high", "medium", "low"]),
        timestamp=datetime.now(timezone.utc).isoformat()
    )

# ==================== ROUTES ====================

@api_router.get("/")
async def root():
    return {"message": "Cyber Intelligence Hub API v1.0"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.model_dump()
    status_obj = StatusCheck(**status_dict)
    doc = status_obj.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    _ = await db.status_checks.insert_one(doc)
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find({}, {"_id": 0}).to_list(1000)
    for check in status_checks:
        if isinstance(check['timestamp'], str):
            check['timestamp'] = datetime.fromisoformat(check['timestamp'])
    return status_checks

# AI Chat Endpoint
@api_router.post("/ai/chat", response_model=AIResponse)
async def ai_chat(request: AIRequest):
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        
        ai_type = request.ai_type
        system_prompt = AI_PROMPTS.get(ai_type, AI_PROMPTS["general"])
        
        # Add context to message if provided
        user_message_text = request.message
        if request.context:
            context_str = "\n".join([f"{k}: {v}" for k, v in request.context.items()])
            user_message_text = f"Contexto:\n{context_str}\n\nConsulta: {request.message}"
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"cyber-intel-{ai_type}-{uuid.uuid4()}",
            system_message=system_prompt
        ).with_model("openai", "gpt-5.2")
        
        user_message = UserMessage(text=user_message_text)
        response = await chat.send_message(user_message)
        
        # Store in MongoDB
        chat_doc = {
            "id": str(uuid.uuid4()),
            "ai_type": ai_type,
            "user_message": request.message,
            "ai_response": response,
            "context": request.context,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        await db.chat_history.insert_one(chat_doc)
        
        return AIResponse(
            response=response,
            ai_type=ai_type,
            timestamp=datetime.now(timezone.utc).isoformat()
        )
    except Exception as e:
        logging.error(f"AI Chat error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error processing AI request: {str(e)}")

# Get simulated attacks
@api_router.get("/attacks/live", response_model=List[AttackData])
async def get_live_attacks():
    attacks = [generate_attack() for _ in range(random.randint(3, 8))]
    return attacks

# Get attack statistics
@api_router.get("/attacks/stats")
async def get_attack_stats():
    return {
        "by_type": {
            "DDoS": random.randint(1000, 5000),
            "Phishing": random.randint(2000, 8000),
            "Ransomware": random.randint(500, 2000),
            "SQL Injection": random.randint(800, 3000),
            "XSS": random.randint(600, 2500),
            "Brute Force": random.randint(3000, 10000),
            "Zero-Day": random.randint(50, 200),
            "MITM": random.randint(200, 800)
        },
        "by_country": {
            "Russia": random.randint(5000, 15000),
            "China": random.randint(8000, 20000),
            "USA": random.randint(3000, 10000),
            "North Korea": random.randint(2000, 8000),
            "Iran": random.randint(1000, 5000),
            "Brazil": random.randint(500, 3000),
            "India": random.randint(800, 4000),
            "Others": random.randint(2000, 8000)
        },
        "severity": {
            "critical": random.randint(100, 500),
            "high": random.randint(500, 2000),
            "medium": random.randint(1000, 5000),
            "low": random.randint(2000, 8000)
        },
        "total_today": random.randint(50000, 150000),
        "blocked": random.randint(40000, 120000),
        "active_threats": random.randint(50, 200)
    }

# Get cyber news
@api_router.get("/news")
async def get_cyber_news():
    return CYBER_NEWS

# Simulated infrastructure search (Shodan-like)
@api_router.get("/infrastructure/search")
async def search_infrastructure(query: str = "webcam"):
    devices = []
    for _ in range(random.randint(5, 15)):
        country = random.choice(COUNTRIES_DATA)
        ports = random.sample([21, 22, 23, 80, 443, 3389, 5900, 8080, 8443], random.randint(1, 4))
        services = {
            21: "FTP",
            22: "SSH",
            23: "Telnet",
            80: "HTTP",
            443: "HTTPS",
            3389: "RDP",
            5900: "VNC",
            8080: "HTTP-Proxy",
            8443: "HTTPS-Alt"
        }
        devices.append({
            "ip": generate_random_ip(),
            "country": country["name"],
            "ports": ports,
            "services": [services.get(p, "Unknown") for p in ports],
            "os": random.choice(["Linux", "Windows Server", "FreeBSD", "Unknown"]),
            "vulnerability_score": random.randint(0, 100),
            "last_seen": datetime.now(timezone.utc).isoformat()
        })
    return {"query": query, "results": devices, "total": len(devices)}

# Get chat history
@api_router.get("/ai/history")
async def get_chat_history(ai_type: Optional[str] = None, limit: int = 50):
    query = {}
    if ai_type:
        query["ai_type"] = ai_type
    history = await db.chat_history.find(query, {"_id": 0}).sort("timestamp", -1).to_list(limit)
    return history

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
