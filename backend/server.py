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

# Shodan API
SHODAN_API_KEY = os.environ.get('SHODAN_API_KEY')
import shodan
shodan_api = shodan.Shodan(SHODAN_API_KEY) if SHODAN_API_KEY else None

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

# Simulated infrastructure search (Shodan-like) - FALLBACK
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

# ==================== SHODAN REAL INTEGRATION ====================

# Search Shodan for vulnerable devices
@api_router.get("/shodan/search")
async def shodan_search(query: str = "vuln:CVE-2024"):
    if not shodan_api:
        raise HTTPException(status_code=500, detail="Shodan API key not configured")
    
    try:
        results = shodan_api.search(query, limit=50)
        devices = []
        
        for match in results.get('matches', []):
            # Extract vulnerability info
            vulns = match.get('vulns', {})
            vuln_list = []
            for cve_id, cve_data in vulns.items():
                vuln_list.append({
                    "cve": cve_id,
                    "cvss": cve_data.get('cvss', 'N/A'),
                    "verified": cve_data.get('verified', False)
                })
            
            # Get location info
            location = match.get('location', {})
            
            devices.append({
                "ip": match.get('ip_str', 'Unknown'),
                "port": match.get('port', 0),
                "hostnames": match.get('hostnames', []),
                "country": location.get('country_name', 'Unknown'),
                "city": location.get('city', 'Unknown'),
                "latitude": location.get('latitude', 0),
                "longitude": location.get('longitude', 0),
                "isp": match.get('isp', 'Unknown'),
                "org": match.get('org', 'Unknown'),
                "os": match.get('os', 'Unknown'),
                "product": match.get('product', 'Unknown'),
                "version": match.get('version', 'Unknown'),
                "vulnerabilities": vuln_list,
                "vuln_count": len(vuln_list),
                "banner": match.get('data', '')[:200] if match.get('data') else '',
                "last_update": match.get('timestamp', datetime.now(timezone.utc).isoformat())
            })
        
        return {
            "query": query,
            "total": results.get('total', 0),
            "results": devices
        }
    except shodan.APIError as e:
        logging.error(f"Shodan API error: {str(e)}")
        raise HTTPException(status_code=400, detail=f"Shodan error: {str(e)}")

# Get info for specific IP
@api_router.get("/shodan/host/{ip}")
async def shodan_host_info(ip: str):
    if not shodan_api:
        raise HTTPException(status_code=500, detail="Shodan API key not configured")
    
    try:
        host = shodan_api.host(ip)
        
        # Extract all vulnerabilities
        vulns = host.get('vulns', [])
        vuln_details = []
        for vuln in vulns:
            vuln_details.append({
                "cve": vuln,
                "verified": True
            })
        
        # Extract services/ports
        services = []
        for item in host.get('data', []):
            services.append({
                "port": item.get('port', 0),
                "protocol": item.get('transport', 'tcp'),
                "product": item.get('product', 'Unknown'),
                "version": item.get('version', ''),
                "banner": item.get('data', '')[:300] if item.get('data') else ''
            })
        
        return {
            "ip": host.get('ip_str', ip),
            "hostnames": host.get('hostnames', []),
            "country": host.get('country_name', 'Unknown'),
            "city": host.get('city', 'Unknown'),
            "latitude": host.get('latitude', 0),
            "longitude": host.get('longitude', 0),
            "isp": host.get('isp', 'Unknown'),
            "org": host.get('org', 'Unknown'),
            "os": host.get('os', 'Unknown'),
            "ports": host.get('ports', []),
            "services": services,
            "vulnerabilities": vuln_details,
            "vuln_count": len(vulns),
            "last_update": host.get('last_update', datetime.now(timezone.utc).isoformat())
        }
    except shodan.APIError as e:
        logging.error(f"Shodan host lookup error: {str(e)}")
        raise HTTPException(status_code=400, detail=f"Shodan error: {str(e)}")

# Get CVE details from Shodan CVEDB
@api_router.get("/shodan/cve/{cve_id}")
async def shodan_cve_info(cve_id: str):
    try:
        import requests
        # Use Shodan's CVEDB API directly (no auth required)
        response = requests.get(f"https://cvedb.shodan.io/cve/{cve_id}", timeout=10)
        
        if response.status_code == 404:
            raise HTTPException(status_code=404, detail=f"CVE {cve_id} not found in Shodan CVEDB")
        elif response.status_code != 200:
            raise HTTPException(status_code=400, detail=f"CVEDB error: {response.status_code}")
        
        cve_data = response.json()
        return {
            "cve_id": cve_id,
            "cvss": cve_data.get('cvss', 'N/A'),
            "cvss3": cve_data.get('cvss3', 'N/A'),
            "summary": cve_data.get('summary', 'No description available'),
            "references": cve_data.get('references', []),
            "affected_products": cve_data.get('cpe', []),
            "published": cve_data.get('published_time', 'Unknown'),
            "epss": cve_data.get('epss', 'N/A'),
            "kev": cve_data.get('kev', False)
        }
    except requests.RequestException as e:
        logging.error(f"CVEDB request error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error connecting to CVEDB: {str(e)}")
    except Exception as e:
        logging.error(f"CVE lookup error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error processing CVE data: {str(e)}")

# Search for devices with specific vulnerabilities
@api_router.get("/shodan/vuln-search")
async def shodan_vuln_search(cve: str = "CVE-2024-0001", limit: int = 20):
    if not shodan_api:
        raise HTTPException(status_code=500, detail="Shodan API key not configured")
    
    try:
        query = f"vuln:{cve}"
        results = shodan_api.search(query, limit=limit)
        
        devices = []
        for match in results.get('matches', []):
            location = match.get('location', {})
            devices.append({
                "ip": match.get('ip_str', 'Unknown'),
                "port": match.get('port', 0),
                "country": location.get('country_name', 'Unknown'),
                "city": location.get('city', 'Unknown'),
                "latitude": location.get('latitude', 0),
                "longitude": location.get('longitude', 0),
                "org": match.get('org', 'Unknown'),
                "product": match.get('product', 'Unknown'),
                "version": match.get('version', '')
            })
        
        return {
            "cve": cve,
            "total_affected": results.get('total', 0),
            "results": devices
        }
    except shodan.APIError as e:
        logging.error(f"Shodan vuln search error: {str(e)}")
        raise HTTPException(status_code=400, detail=f"Shodan error: {str(e)}")

# Get Shodan API info (credits, usage)
@api_router.get("/shodan/info")
async def shodan_api_info():
    if not shodan_api:
        raise HTTPException(status_code=500, detail="Shodan API key not configured")
    
    try:
        info = shodan_api.info()
        return {
            "plan": info.get('plan', 'Unknown'),
            "query_credits": info.get('query_credits', 0),
            "scan_credits": info.get('scan_credits', 0),
            "monitored_ips": info.get('monitored_ips', 0)
        }
    except shodan.APIError as e:
        logging.error(f"Shodan info error: {str(e)}")
        raise HTTPException(status_code=400, detail=f"Shodan error: {str(e)}")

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
