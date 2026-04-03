import { useState, useEffect, useRef, useCallback } from "react";
import "@/App.css";
import axios from "axios";
import Globe from "react-globe.gl";
import { MapContainer, TileLayer, Marker, Popup, Polyline } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement,
} from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import {
  Shield,
  Globe as GlobeIcon,
  Bot,
  Search,
  Sword,
  Terminal,
  Wifi,
  Bug,
  Server,
  Brain,
  AlertTriangle,
  Activity,
  Newspaper,
  BarChart3,
  Send,
  Map,
  Loader2,
  ChevronRight,
  Zap,
  Target,
  Radio,
} from "lucide-react";

// Register ChartJS
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement
);

// Fix Leaflet default marker icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// AI Types Configuration
const AI_TYPES = [
  { id: "general", name: "IA General", icon: Bot, color: "#00f0ff", description: "Chat sobre ciberseguridad" },
  { id: "analyst", name: "Analista", icon: Search, color: "#ff6600", description: "Análisis de ataques" },
  { id: "defensive", name: "Defensiva", icon: Shield, color: "#00ff88", description: "Protección de sistemas" },
  { id: "pentesting", name: "Pentesting", icon: Terminal, color: "#ff00aa", description: "Herramientas y técnicas" },
  { id: "osint", name: "OSINT", icon: Wifi, color: "#9d00ff", description: "Inteligencia de fuentes abiertas" },
  { id: "malware", name: "Malware", icon: Bug, color: "#ff0044", description: "Análisis de malware" },
  { id: "infrastructure", name: "Infraestructura", icon: Server, color: "#0066ff", description: "Dispositivos expuestos" },
  { id: "advanced", name: "Avanzada", icon: Brain, color: "#ffcc00", description: "Asistente avanzado" },
];

// Matrix Rain Component
const MatrixRain = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const chars = "アァカサタナハマヤャラワガザダバパイィキシチニヒミリヰギジヂビピウゥクスツヌフムユュルグズブヅプエェケセテネヘメレヱゲゼデベペオォコソトノホモヨョロヲゴゾドボポヴッン0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const charArray = chars.split("");
    const fontSize = 14;
    const columns = canvas.width / fontSize;
    const drops = [];

    for (let i = 0; i < columns; i++) {
      drops[i] = Math.random() * -100;
    }

    const draw = () => {
      ctx.fillStyle = "rgba(10, 10, 15, 0.05)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = "#00f0ff";
      ctx.font = fontSize + "px monospace";

      for (let i = 0; i < drops.length; i++) {
        const text = charArray[Math.floor(Math.random() * charArray.length)];
        ctx.fillText(text, i * fontSize, drops[i] * fontSize);

        if (drops[i] * fontSize > canvas.height && Math.random() > 0.975) {
          drops[i] = 0;
        }
        drops[i]++;
      }
    };

    const interval = setInterval(draw, 50);
    return () => clearInterval(interval);
  }, []);

  return <canvas ref={canvasRef} className="matrix-bg" />;
};

// Attack Animation Arc for Globe
const generateArcsData = (attacks) => {
  return attacks.map((attack) => ({
    startLat: attack.source_lat,
    startLng: attack.source_lng,
    endLat: attack.target_lat,
    endLng: attack.target_lng,
    color: attack.severity === "critical" ? "#ff0044" : 
           attack.severity === "high" ? "#ff6600" : 
           attack.severity === "medium" ? "#ffcc00" : "#00ff88",
    stroke: attack.severity === "critical" ? 2 : 1,
  }));
};

// Generate points for Globe
const generatePointsData = (attacks) => {
  const points = [];
  attacks.forEach((attack) => {
    points.push({
      lat: attack.source_lat,
      lng: attack.source_lng,
      size: 0.5,
      color: "#ff0044",
      label: `${attack.source_country} (Source)`,
    });
    points.push({
      lat: attack.target_lat,
      lng: attack.target_lng,
      size: 0.5,
      color: "#00ff88",
      label: `${attack.target_country} (Target)`,
    });
  });
  return points;
};

function App() {
  // State
  const [activeSection, setActiveSection] = useState("dashboard");
  const [activeAI, setActiveAI] = useState("general");
  const [mapMode, setMapMode] = useState("3d");
  const [attacks, setAttacks] = useState([]);
  const [stats, setStats] = useState(null);
  const [news, setNews] = useState([]);
  const [chatMessages, setChatMessages] = useState({});
  const [inputMessage, setInputMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [contextIP, setContextIP] = useState("");
  const [contextType, setContextType] = useState("");
  const [infraResults, setInfraResults] = useState([]);
  const [infraQuery, setInfraQuery] = useState("");
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // Shodan state
  const [shodanQuery, setShodanQuery] = useState("");
  const [shodanResults, setShodanResults] = useState([]);
  const [shodanTotal, setShodanTotal] = useState(0);
  const [shodanLoading, setShodanLoading] = useState(false);
  const [selectedHost, setSelectedHost] = useState(null);
  const [hostDetails, setHostDetails] = useState(null);
  const [shodanApiInfo, setShodanApiInfo] = useState(null);
  const [cveSearch, setCveSearch] = useState("");
  const [cveResults, setCveResults] = useState([]);
  const [ipSearch, setIpSearch] = useState("");
  
  const chatEndRef = useRef(null);
  const globeRef = useRef();

  // Fetch data
  const fetchAttacks = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/attacks/live`);
      setAttacks(response.data);
    } catch (error) {
      console.error("Error fetching attacks:", error);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/attacks/stats`);
      setStats(response.data);
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  }, []);

  const fetchNews = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/news`);
      setNews(response.data);
    } catch (error) {
      console.error("Error fetching news:", error);
    }
  }, []);

  const searchInfrastructure = async () => {
    if (!infraQuery.trim()) return;
    setIsLoading(true);
    try {
      const response = await axios.get(`${API}/infrastructure/search?query=${encodeURIComponent(infraQuery)}`);
      setInfraResults(response.data.results);
    } catch (error) {
      console.error("Error searching infrastructure:", error);
    }
    setIsLoading(false);
  };

  // Shodan functions
  const searchShodan = async () => {
    if (!shodanQuery.trim()) return;
    setShodanLoading(true);
    try {
      const response = await axios.get(`${API}/shodan/search?query=${encodeURIComponent(shodanQuery)}`);
      setShodanResults(response.data.results || []);
      setShodanTotal(response.data.total || 0);
    } catch (error) {
      console.error("Error searching Shodan:", error);
      // If search fails (free plan), show a message
      if (error.response?.status === 400) {
        alert("La búsqueda general requiere un plan de pago de Shodan. Usa 'Buscar por IP' que está disponible en el plan gratuito.");
      }
    }
    setShodanLoading(false);
  };

  const searchByIP = async () => {
    if (!ipSearch.trim()) return;
    setShodanLoading(true);
    setHostDetails(null);
    try {
      const response = await axios.get(`${API}/shodan/host/${ipSearch.trim()}`);
      setHostDetails(response.data);
      setShodanResults([{
        ip: response.data.ip,
        port: response.data.ports?.[0] || 0,
        country: response.data.country,
        city: response.data.city,
        latitude: response.data.latitude,
        longitude: response.data.longitude,
        org: response.data.org,
        product: response.data.services?.[0]?.product || 'Unknown',
        version: response.data.services?.[0]?.version || '',
        vulnerabilities: response.data.vulnerabilities || []
      }]);
      setShodanTotal(1);
    } catch (error) {
      console.error("Error getting host details:", error);
      alert("Error buscando IP: " + (error.response?.data?.detail || error.message));
    }
    setShodanLoading(false);
  };

  const getHostDetails = async (ip) => {
    setSelectedHost(ip);
    setShodanLoading(true);
    try {
      const response = await axios.get(`${API}/shodan/host/${ip}`);
      setHostDetails(response.data);
    } catch (error) {
      console.error("Error getting host details:", error);
      alert("Error obteniendo detalles: " + (error.response?.data?.detail || error.message));
    }
    setShodanLoading(false);
  };

  const searchVulnerableSystems = async () => {
    if (!cveSearch.trim()) return;
    setShodanLoading(true);
    try {
      const response = await axios.get(`${API}/shodan/vuln-search?cve=${encodeURIComponent(cveSearch)}`);
      setCveResults(response.data.results || []);
      setShodanTotal(response.data.total_affected || 0);
    } catch (error) {
      console.error("Error searching CVE:", error);
      alert("Error buscando CVE: " + (error.response?.data?.detail || error.message));
    }
    setShodanLoading(false);
  };

  const fetchShodanInfo = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/shodan/info`);
      setShodanApiInfo(response.data);
    } catch (error) {
      console.error("Error fetching Shodan info:", error);
    }
  }, []);

  // Send message to AI
  const sendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    const userMessage = inputMessage;
    setInputMessage("");
    setIsLoading(true);

    // Add user message to chat
    const newMessages = [...(chatMessages[activeAI] || []), { role: "user", content: userMessage }];
    setChatMessages((prev) => ({ ...prev, [activeAI]: newMessages }));

    try {
      const context = {};
      if (contextIP) context.ip = contextIP;
      if (contextType) context.attack_type = contextType;

      const response = await axios.post(`${API}/ai/chat`, {
        ai_type: activeAI,
        message: userMessage,
        context: Object.keys(context).length > 0 ? context : null,
      });

      setChatMessages((prev) => ({
        ...prev,
        [activeAI]: [...(prev[activeAI] || []), { role: "user", content: userMessage }, { role: "ai", content: response.data.response }],
      }));
    } catch (error) {
      console.error("Error sending message:", error);
      setChatMessages((prev) => ({
        ...prev,
        [activeAI]: [...(prev[activeAI] || []), { role: "ai", content: "Error: No se pudo procesar la solicitud. Intenta de nuevo." }],
      }));
    }
    setIsLoading(false);
  };

  // Effects
  useEffect(() => {
    fetchAttacks();
    fetchStats();
    fetchNews();
    fetchShodanInfo();

    const attackInterval = setInterval(fetchAttacks, 5000);
    const statsInterval = setInterval(fetchStats, 10000);
    const timeInterval = setInterval(() => setCurrentTime(new Date()), 1000);

    return () => {
      clearInterval(attackInterval);
      clearInterval(statsInterval);
      clearInterval(timeInterval);
    };
  }, [fetchAttacks, fetchStats, fetchNews, fetchShodanInfo]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, activeAI]);

  useEffect(() => {
    if (globeRef.current) {
      globeRef.current.controls().autoRotate = true;
      globeRef.current.controls().autoRotateSpeed = 0.5;
    }
  }, []);

  // Chart data
  const attackTypeChartData = {
    labels: stats ? Object.keys(stats.by_type) : [],
    datasets: [
      {
        label: "Ataques",
        data: stats ? Object.values(stats.by_type) : [],
        backgroundColor: ["#ff0044", "#ff6600", "#ffcc00", "#00ff88", "#00f0ff", "#0066ff", "#9d00ff", "#ff00aa"],
        borderWidth: 0,
      },
    ],
  };

  const countryChartData = {
    labels: stats ? Object.keys(stats.by_country) : [],
    datasets: [
      {
        label: "Ataques por País",
        data: stats ? Object.values(stats.by_country) : [],
        backgroundColor: "rgba(0, 240, 255, 0.6)",
        borderColor: "#00f0ff",
        borderWidth: 1,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
    },
    scales: {
      x: {
        ticks: { color: "rgba(255,255,255,0.5)", font: { size: 10 } },
        grid: { color: "rgba(0, 240, 255, 0.1)" },
      },
      y: {
        ticks: { color: "rgba(255,255,255,0.5)", font: { size: 10 } },
        grid: { color: "rgba(0, 240, 255, 0.1)" },
      },
    },
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "right",
        labels: { color: "rgba(255,255,255,0.7)", font: { size: 10 }, padding: 10 },
      },
    },
  };

  const getVulnClass = (score) => {
    if (score >= 80) return "critical";
    if (score >= 60) return "high";
    if (score >= 40) return "medium";
    return "low";
  };

  // Navigation sections
  const navSections = [
    { id: "dashboard", name: "Dashboard", icon: Activity },
    { id: "attacks", name: "Ataques en Vivo", icon: Target },
    { id: "ai", name: "Sistema Multi-IA", icon: Brain },
    { id: "stats", name: "Estadísticas", icon: BarChart3 },
    { id: "news", name: "Noticias", icon: Newspaper },
    { id: "shodan", name: "Shodan.io", icon: Search },
    { id: "infrastructure", name: "Infraestructura", icon: Server },
  ];

  return (
    <div className="App min-h-screen bg-[#0a0a0f] grid-bg hex-pattern">
      <MatrixRain />
      <div className="scanlines" />

      {/* Header */}
      <header className="cyber-header" data-testid="main-header">
        <div className="logo glitch" data-text="CYBER INTEL HUB">
          <div className="logo-icon">
            <Shield size={24} color="#0a0a0f" />
          </div>
          <span>CYBER INTEL HUB</span>
        </div>
        
        <div className="flex items-center gap-6">
          <div className="status-indicator">
            <span className="status-dot online" />
            <span style={{ color: "#00ff88" }}>SISTEMA ACTIVO</span>
          </div>
          <div className="status-indicator">
            <Radio size={14} className="text-cyan-400 animate-pulse" />
            <span style={{ color: "#00f0ff" }}>{currentTime.toLocaleTimeString()}</span>
          </div>
          {stats && (
            <div className="status-indicator">
              <AlertTriangle size={14} className="text-red-500" />
              <span style={{ color: "#ff0044" }}>{stats.active_threats} AMENAZAS</span>
            </div>
          )}
        </div>
      </header>

      {/* Alert Banner */}
      <div className="alert-banner">
        <AlertTriangle size={20} color="#ff0044" />
        <span style={{ color: "#ff0044", fontFamily: "Orbitron", fontSize: "12px" }}>
          ALERTA DE SEGURIDAD: Monitoreo activo de amenazas globales en tiempo real
        </span>
        <Zap size={16} color="#ff0044" className="ml-auto animate-pulse" />
      </div>

      {/* Navigation */}
      <nav className="px-5 py-3">
        <div className="nav-tabs" data-testid="main-nav">
          {navSections.map((section) => (
            <button
              key={section.id}
              className={`nav-tab ${activeSection === section.id ? "active" : ""}`}
              onClick={() => setActiveSection(section.id)}
              data-testid={`nav-${section.id}`}
            >
              <section.icon size={14} className="nav-tab-icon" />
              {section.name}
            </button>
          ))}
        </div>
      </nav>

      {/* Main Content */}
      <main className="p-5">
        {/* Dashboard Section */}
        {activeSection === "dashboard" && (
          <div className="dashboard-grid" data-testid="dashboard-section">
            {/* Left Column - Map & Stats */}
            <div className="space-y-5">
              {/* Stats Cards */}
              <div className="stats-grid">
                <div className="cyber-panel stat-card" data-testid="stat-total">
                  <div className="stat-value">{stats?.total_today?.toLocaleString() || "..."}</div>
                  <div className="stat-label">Ataques Hoy</div>
                </div>
                <div className="cyber-panel stat-card" data-testid="stat-blocked">
                  <div className="stat-value" style={{ color: "#00ff88" }}>
                    {stats?.blocked?.toLocaleString() || "..."}
                  </div>
                  <div className="stat-label">Bloqueados</div>
                </div>
                <div className="cyber-panel stat-card" data-testid="stat-threats">
                  <div className="stat-value" style={{ color: "#ff0044" }}>
                    {stats?.active_threats || "..."}
                  </div>
                  <div className="stat-label">Amenazas Activas</div>
                </div>
                <div className="cyber-panel stat-card">
                  <div className="stat-value" style={{ color: "#ffcc00" }}>
                    {stats ? Math.round((stats.blocked / stats.total_today) * 100) : "..."}%
                  </div>
                  <div className="stat-label">Tasa de Bloqueo</div>
                </div>
              </div>

              {/* Globe / Map */}
              <div className="cyber-panel">
                <div className="panel-header">
                  <div className="panel-title">
                    <div className="panel-title-icon">
                      <GlobeIcon size={14} color="#00f0ff" />
                    </div>
                    MAPA DE ATAQUES GLOBAL
                  </div>
                  <div className="map-controls">
                    <button
                      className={`cyber-btn map-toggle ${mapMode === "3d" ? "active" : ""}`}
                      onClick={() => setMapMode("3d")}
                      data-testid="map-3d-toggle"
                    >
                      3D
                    </button>
                    <button
                      className={`cyber-btn map-toggle ${mapMode === "2d" ? "active" : ""}`}
                      onClick={() => setMapMode("2d")}
                      data-testid="map-2d-toggle"
                    >
                      2D
                    </button>
                  </div>
                </div>
                
                <div className="globe-container" data-testid="map-container">
                  {mapMode === "3d" ? (
                    <Globe
                      ref={globeRef}
                      globeImageUrl="//unpkg.com/three-globe/example/img/earth-night.jpg"
                      bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png"
                      backgroundImageUrl="//unpkg.com/three-globe/example/img/night-sky.png"
                      arcsData={generateArcsData(attacks)}
                      arcColor="color"
                      arcStroke="stroke"
                      arcDashLength={0.5}
                      arcDashGap={0.2}
                      arcDashAnimateTime={2000}
                      pointsData={generatePointsData(attacks)}
                      pointAltitude={0.01}
                      pointColor="color"
                      pointRadius="size"
                      atmosphereColor="#00f0ff"
                      atmosphereAltitude={0.15}
                    />
                  ) : (
                    <MapContainer
                      center={[20, 0]}
                      zoom={2}
                      style={{ height: "100%", width: "100%" }}
                      scrollWheelZoom={true}
                    >
                      <TileLayer
                        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                        attribution='&copy; <a href="https://carto.com/">CARTO</a>'
                      />
                      {attacks.map((attack) => (
                        <Polyline
                          key={attack.id}
                          positions={[
                            [attack.source_lat, attack.source_lng],
                            [attack.target_lat, attack.target_lng],
                          ]}
                          color={
                            attack.severity === "critical" ? "#ff0044" :
                            attack.severity === "high" ? "#ff6600" :
                            attack.severity === "medium" ? "#ffcc00" : "#00ff88"
                          }
                          weight={2}
                          opacity={0.7}
                        />
                      ))}
                      {attacks.map((attack) => (
                        <Marker key={`source-${attack.id}`} position={[attack.source_lat, attack.source_lng]}>
                          <Popup>
                            <strong>{attack.attack_type}</strong><br />
                            From: {attack.source_country}<br />
                            IP: {attack.source_ip}
                          </Popup>
                        </Marker>
                      ))}
                    </MapContainer>
                  )}
                </div>
              </div>

              {/* Charts */}
              <div className="grid grid-cols-2 gap-5">
                <div className="cyber-panel">
                  <div className="panel-header">
                    <div className="panel-title">
                      <div className="panel-title-icon">
                        <BarChart3 size={14} color="#00f0ff" />
                      </div>
                      ATAQUES POR PAÍS
                    </div>
                  </div>
                  <div className="chart-container">
                    <Bar data={countryChartData} options={chartOptions} />
                  </div>
                </div>
                <div className="cyber-panel">
                  <div className="panel-header">
                    <div className="panel-title">
                      <div className="panel-title-icon">
                        <Target size={14} color="#00f0ff" />
                      </div>
                      TIPOS DE ATAQUE
                    </div>
                  </div>
                  <div className="chart-container">
                    <Doughnut data={attackTypeChartData} options={doughnutOptions} />
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column - Attack Feed & Quick AI */}
            <div className="space-y-5">
              {/* Live Attack Feed */}
              <div className="cyber-panel">
                <div className="panel-header">
                  <div className="panel-title">
                    <div className="panel-title-icon">
                      <Activity size={14} color="#ff0044" />
                    </div>
                    FEED DE ATAQUES EN VIVO
                  </div>
                </div>
                <div className="attack-feed" data-testid="attack-feed">
                  {attacks.map((attack) => (
                    <div key={attack.id} className="attack-item">
                      <div className={`attack-severity ${attack.severity}`} />
                      <div className="attack-info">
                        <div className="attack-type">{attack.attack_type}</div>
                        <div className="attack-route">
                          <span>{attack.source_country}</span>
                          <ChevronRight size={12} />
                          <span>{attack.target_country}</span>
                        </div>
                        <div className="attack-time">
                          {attack.source_ip} → {attack.target_ip}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick AI Chat */}
              <div className="cyber-panel" style={{ height: "400px" }}>
                <div className="panel-header">
                  <div className="panel-title">
                    <div className="panel-title-icon">
                      <Bot size={14} color="#00f0ff" />
                    </div>
                    ASISTENTE IA RÁPIDO
                  </div>
                </div>
                <div className="chat-container" style={{ height: "calc(100% - 60px)" }}>
                  <div className="chat-messages">
                    {(chatMessages["general"] || []).slice(-5).map((msg, idx) => (
                      <div key={idx} className={`chat-message ${msg.role}`}>
                        <div className="terminal-text">{msg.content}</div>
                      </div>
                    ))}
                    {isLoading && activeAI === "general" && (
                      <div className="typing-indicator">
                        <div className="typing-dot" />
                        <div className="typing-dot" />
                        <div className="typing-dot" />
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>
                  <div className="chat-input-container">
                    <input
                      type="text"
                      className="cyber-input chat-input"
                      placeholder="Pregunta sobre ciberseguridad..."
                      value={activeAI === "general" ? inputMessage : ""}
                      onChange={(e) => {
                        setActiveAI("general");
                        setInputMessage(e.target.value);
                      }}
                      onKeyPress={(e) => e.key === "Enter" && sendMessage()}
                      data-testid="quick-chat-input"
                    />
                    <button
                      className="cyber-btn send-btn"
                      onClick={sendMessage}
                      disabled={isLoading}
                      data-testid="quick-chat-send"
                    >
                      {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Attacks Section */}
        {activeSection === "attacks" && (
          <div className="space-y-5" data-testid="attacks-section">
            <h2 className="section-title">VISUALIZACIÓN DE ATAQUES EN TIEMPO REAL</h2>
            
            <div className="cyber-panel">
              <div className="panel-header">
                <div className="panel-title">
                  <div className="panel-title-icon">
                    <GlobeIcon size={14} color="#00f0ff" />
                  </div>
                  MAPA GLOBAL DE CIBERATAQUES
                </div>
                <div className="map-controls">
                  <button
                    className={`cyber-btn map-toggle ${mapMode === "3d" ? "active" : ""}`}
                    onClick={() => setMapMode("3d")}
                  >
                    GLOBE 3D
                  </button>
                  <button
                    className={`cyber-btn map-toggle ${mapMode === "2d" ? "active" : ""}`}
                    onClick={() => setMapMode("2d")}
                  >
                    MAPA 2D
                  </button>
                </div>
              </div>
              
              <div className="globe-container" style={{ height: "600px" }}>
                {mapMode === "3d" ? (
                  <Globe
                    ref={globeRef}
                    globeImageUrl="//unpkg.com/three-globe/example/img/earth-night.jpg"
                    bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png"
                    backgroundImageUrl="//unpkg.com/three-globe/example/img/night-sky.png"
                    arcsData={generateArcsData(attacks)}
                    arcColor="color"
                    arcStroke="stroke"
                    arcDashLength={0.5}
                    arcDashGap={0.2}
                    arcDashAnimateTime={2000}
                    pointsData={generatePointsData(attacks)}
                    pointAltitude={0.01}
                    pointColor="color"
                    pointRadius="size"
                    atmosphereColor="#00f0ff"
                    atmosphereAltitude={0.15}
                  />
                ) : (
                  <MapContainer
                    center={[20, 0]}
                    zoom={2}
                    style={{ height: "100%", width: "100%" }}
                    scrollWheelZoom={true}
                  >
                    <TileLayer
                      url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                      attribution='&copy; <a href="https://carto.com/">CARTO</a>'
                    />
                    {attacks.map((attack) => (
                      <Polyline
                        key={attack.id}
                        positions={[
                          [attack.source_lat, attack.source_lng],
                          [attack.target_lat, attack.target_lng],
                        ]}
                        color={
                          attack.severity === "critical" ? "#ff0044" :
                          attack.severity === "high" ? "#ff6600" :
                          attack.severity === "medium" ? "#ffcc00" : "#00ff88"
                        }
                        weight={2}
                        opacity={0.7}
                      />
                    ))}
                  </MapContainer>
                )}
              </div>
            </div>

            {/* Attack Types Info */}
            <div className="grid grid-cols-4 gap-4">
              {[
                { type: "DDoS", icon: Zap, color: "#ff0044", desc: "Denegación de servicio distribuida" },
                { type: "Phishing", icon: Target, color: "#ff6600", desc: "Suplantación de identidad" },
                { type: "Ransomware", icon: Bug, color: "#9d00ff", desc: "Secuestro de datos" },
                { type: "Exploit", icon: Terminal, color: "#00f0ff", desc: "Explotación de vulnerabilidades" },
              ].map((item) => (
                <div key={item.type} className="cyber-panel p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <item.icon size={24} color={item.color} />
                    <span style={{ color: item.color, fontFamily: "Orbitron", fontWeight: 600 }}>{item.type}</span>
                  </div>
                  <p className="text-xs text-gray-400">{item.desc}</p>
                  <div className="mt-3 h-1 rounded" style={{ background: `linear-gradient(90deg, ${item.color}, transparent)` }} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* AI Section */}
        {activeSection === "ai" && (
          <div className="space-y-5" data-testid="ai-section">
            <h2 className="section-title">SISTEMA MULTI-INTELIGENCIA ARTIFICIAL</h2>
            
            <div className="cyber-panel">
              {/* AI Tabs */}
              <div className="ai-tabs">
                {AI_TYPES.map((ai) => (
                  <button
                    key={ai.id}
                    className={`ai-tab ${activeAI === ai.id ? "active" : ""}`}
                    onClick={() => setActiveAI(ai.id)}
                    style={{ borderColor: activeAI === ai.id ? ai.color : "transparent" }}
                    data-testid={`ai-tab-${ai.id}`}
                  >
                    <ai.icon size={14} style={{ color: ai.color }} />
                    <span>{ai.name}</span>
                  </button>
                ))}
              </div>

              {/* AI Description */}
              <div className="p-4 border-b border-cyan-500/10">
                <div className="flex items-center gap-3">
                  {(() => {
                    const currentAI = AI_TYPES.find((ai) => ai.id === activeAI);
                    const IconComponent = currentAI?.icon || Bot;
                    return (
                      <>
                        <IconComponent size={24} style={{ color: currentAI?.color }} />
                        <div>
                          <h3 style={{ color: currentAI?.color, fontFamily: "Orbitron", fontSize: "16px" }}>
                            {currentAI?.name}
                          </h3>
                          <p className="text-xs text-gray-400">{currentAI?.description}</p>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Context Input for Analyst */}
              {(activeAI === "analyst" || activeAI === "malware") && (
                <div className="context-input">
                  <input
                    type="text"
                    className="cyber-input"
                    placeholder="IP Address (opcional)"
                    value={contextIP}
                    onChange={(e) => setContextIP(e.target.value)}
                    data-testid="context-ip"
                  />
                  <input
                    type="text"
                    className="cyber-input"
                    placeholder="Tipo de ataque (opcional)"
                    value={contextType}
                    onChange={(e) => setContextType(e.target.value)}
                    data-testid="context-type"
                  />
                </div>
              )}

              {/* Chat Container */}
              <div className="ai-section">
                <div className="chat-container">
                  <div className="chat-messages">
                    {(chatMessages[activeAI] || []).length === 0 && (
                      <div className="text-center text-gray-500 py-10">
                        <Bot size={48} className="mx-auto mb-4 opacity-30" />
                        <p>Escribe un mensaje para comenzar la conversación</p>
                      </div>
                    )}
                    {(chatMessages[activeAI] || []).map((msg, idx) => (
                      <div key={idx} className={`chat-message ${msg.role}`}>
                        <div className="terminal-text">{msg.content}</div>
                      </div>
                    ))}
                    {isLoading && (
                      <div className="typing-indicator">
                        <div className="typing-dot" />
                        <div className="typing-dot" />
                        <div className="typing-dot" />
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>
                  <div className="chat-input-container">
                    <input
                      type="text"
                      className="cyber-input chat-input"
                      placeholder={`Pregunta a ${AI_TYPES.find((ai) => ai.id === activeAI)?.name}...`}
                      value={inputMessage}
                      onChange={(e) => setInputMessage(e.target.value)}
                      onKeyPress={(e) => e.key === "Enter" && sendMessage()}
                      data-testid="ai-chat-input"
                    />
                    <button
                      className="cyber-btn send-btn"
                      onClick={sendMessage}
                      disabled={isLoading}
                      data-testid="ai-chat-send"
                    >
                      {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Stats Section */}
        {activeSection === "stats" && (
          <div className="space-y-5" data-testid="stats-section">
            <h2 className="section-title">PANEL DE INTELIGENCIA Y ESTADÍSTICAS</h2>
            
            <div className="stats-grid">
              <div className="cyber-panel stat-card">
                <div className="stat-value">{stats?.total_today?.toLocaleString() || "..."}</div>
                <div className="stat-label">Total Ataques Hoy</div>
              </div>
              <div className="cyber-panel stat-card">
                <div className="stat-value" style={{ color: "#00ff88" }}>
                  {stats?.blocked?.toLocaleString() || "..."}
                </div>
                <div className="stat-label">Ataques Bloqueados</div>
              </div>
              <div className="cyber-panel stat-card">
                <div className="stat-value" style={{ color: "#ff0044" }}>
                  {stats?.severity?.critical || "..."}
                </div>
                <div className="stat-label">Críticos</div>
              </div>
              <div className="cyber-panel stat-card">
                <div className="stat-value" style={{ color: "#ff6600" }}>
                  {stats?.severity?.high || "..."}
                </div>
                <div className="stat-label">Alto Riesgo</div>
              </div>
              <div className="cyber-panel stat-card">
                <div className="stat-value" style={{ color: "#ffcc00" }}>
                  {stats?.severity?.medium || "..."}
                </div>
                <div className="stat-label">Medio Riesgo</div>
              </div>
              <div className="cyber-panel stat-card">
                <div className="stat-value" style={{ color: "#00f0ff" }}>
                  {stats?.active_threats || "..."}
                </div>
                <div className="stat-label">Amenazas Activas</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-5">
              <div className="cyber-panel">
                <div className="panel-header">
                  <div className="panel-title">
                    <div className="panel-title-icon">
                      <BarChart3 size={14} color="#00f0ff" />
                    </div>
                    DISTRIBUCIÓN POR PAÍS DE ORIGEN
                  </div>
                </div>
                <div className="chart-container" style={{ height: "350px" }}>
                  <Bar data={countryChartData} options={chartOptions} />
                </div>
              </div>
              <div className="cyber-panel">
                <div className="panel-header">
                  <div className="panel-title">
                    <div className="panel-title-icon">
                      <Target size={14} color="#00f0ff" />
                    </div>
                    DISTRIBUCIÓN POR TIPO DE ATAQUE
                  </div>
                </div>
                <div className="chart-container" style={{ height: "350px" }}>
                  <Doughnut data={attackTypeChartData} options={doughnutOptions} />
                </div>
              </div>
            </div>

            {/* Severity Distribution */}
            <div className="cyber-panel p-5">
              <div className="panel-title mb-5">
                <div className="panel-title-icon">
                  <AlertTriangle size={14} color="#00f0ff" />
                </div>
                DISTRIBUCIÓN POR SEVERIDAD
              </div>
              <div className="grid grid-cols-4 gap-4">
                {stats && Object.entries(stats.severity).map(([level, count]) => (
                  <div key={level} className="text-center">
                    <div
                      className="h-32 rounded flex items-end justify-center mb-2"
                      style={{
                        background: `linear-gradient(180deg, ${
                          level === "critical" ? "#ff0044" :
                          level === "high" ? "#ff6600" :
                          level === "medium" ? "#ffcc00" : "#00ff88"
                        }20, transparent)`,
                      }}
                    >
                      <div
                        className="w-full rounded-t"
                        style={{
                          height: `${(count / Math.max(...Object.values(stats.severity))) * 100}%`,
                          background: level === "critical" ? "#ff0044" :
                                     level === "high" ? "#ff6600" :
                                     level === "medium" ? "#ffcc00" : "#00ff88",
                        }}
                      />
                    </div>
                    <div className="text-lg font-bold" style={{
                      color: level === "critical" ? "#ff0044" :
                             level === "high" ? "#ff6600" :
                             level === "medium" ? "#ffcc00" : "#00ff88"
                    }}>
                      {count.toLocaleString()}
                    </div>
                    <div className="text-xs text-gray-400 uppercase">{level}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* News Section */}
        {activeSection === "news" && (
          <div className="space-y-5" data-testid="news-section">
            <h2 className="section-title">NOTICIAS DE CIBERSEGURIDAD</h2>
            
            <div className="grid grid-cols-2 gap-5">
              <div className="cyber-panel p-5">
                <div className="panel-title mb-5">
                  <div className="panel-title-icon">
                    <Newspaper size={14} color="#00f0ff" />
                  </div>
                  ÚLTIMAS NOTICIAS
                </div>
                <div className="news-grid">
                  {news.map((item) => (
                    <div key={item.id} className="news-item">
                      <div className="news-title">{item.title}</div>
                      <div className="news-description">{item.description}</div>
                      <div className="news-meta">
                        <span>{item.source}</span>
                        <span>{item.date}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="cyber-panel p-5">
                <div className="panel-title mb-5">
                  <div className="panel-title-icon">
                    <Activity size={14} color="#ff0044" />
                  </div>
                  VIDEO EN VIVO
                </div>
                <div className="aspect-video bg-black/50 rounded-lg flex items-center justify-center">
                  <iframe
                    width="100%"
                    height="100%"
                    src="https://www.youtube.com/embed/dQw4w9WgXcQ"
                    title="Cyber Security News"
                    frameBorder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="rounded-lg"
                  />
                </div>
                <p className="text-xs text-gray-500 mt-3 text-center">
                  Transmisión de noticias de ciberseguridad
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Shodan.io Real Section */}
        {activeSection === "shodan" && (
          <div className="space-y-5" data-testid="shodan-section">
            <h2 className="section-title">SHODAN.IO - BÚSQUEDA DE VULNERABILIDADES REAL</h2>
            
            {/* API Info */}
            {shodanApiInfo && (
              <div className="grid grid-cols-4 gap-4">
                <div className="cyber-panel p-4 text-center">
                  <div className="text-2xl font-bold text-cyan-400">{shodanApiInfo.plan}</div>
                  <div className="text-xs text-gray-400">Plan</div>
                </div>
                <div className="cyber-panel p-4 text-center">
                  <div className="text-2xl font-bold text-green-400">{shodanApiInfo.query_credits}</div>
                  <div className="text-xs text-gray-400">Query Credits</div>
                </div>
                <div className="cyber-panel p-4 text-center">
                  <div className="text-2xl font-bold text-purple-400">{shodanApiInfo.scan_credits}</div>
                  <div className="text-xs text-gray-400">Scan Credits</div>
                </div>
                <div className="cyber-panel p-4 text-center">
                  <div className="text-2xl font-bold text-orange-400">{shodanTotal.toLocaleString()}</div>
                  <div className="text-xs text-gray-400">Resultados Totales</div>
                </div>
              </div>
            )}

            {/* Search Panels */}
            <div className="grid grid-cols-3 gap-5">
              {/* IP Search - FREE */}
              <div className="cyber-panel p-5 border-2 border-green-500/50">
                <div className="panel-title mb-4">
                  <div className="panel-title-icon">
                    <Target size={14} color="#00ff88" />
                  </div>
                  BUSCAR POR IP <span className="text-green-400 text-xs ml-2">GRATIS</span>
                </div>
                <div className="flex gap-3 mb-4">
                  <input
                    type="text"
                    className="cyber-input flex-1"
                    placeholder="Ej: 8.8.8.8, 1.1.1.1..."
                    value={ipSearch}
                    onChange={(e) => setIpSearch(e.target.value)}
                    onKeyPress={(e) => e.key === "Enter" && searchByIP()}
                    data-testid="ip-search-input"
                  />
                  <button
                    className="cyber-btn"
                    onClick={searchByIP}
                    disabled={shodanLoading}
                    data-testid="ip-search-btn"
                    style={{ borderColor: "#00ff88", color: "#00ff88" }}
                  >
                    {shodanLoading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                  </button>
                </div>
                <div className="text-xs text-gray-500 space-y-1">
                  <p className="text-green-400">✓ Disponible en plan gratuito</p>
                  <p>IPs de ejemplo para probar:</p>
                  <p className="text-cyan-400">• 8.8.8.8 - Google DNS</p>
                  <p className="text-cyan-400">• 1.1.1.1 - Cloudflare DNS</p>
                </div>
              </div>

              {/* General Search */}
              <div className="cyber-panel p-5">
                <div className="panel-title mb-4">
                  <div className="panel-title-icon">
                    <Search size={14} color="#00f0ff" />
                  </div>
                  BÚSQUEDA GENERAL <span className="text-yellow-400 text-xs ml-2">PREMIUM</span>
                </div>
                <div className="flex gap-3 mb-4">
                  <input
                    type="text"
                    className="cyber-input flex-1"
                    placeholder="Ej: apache vuln:CVE-2024, port:22 country:ES..."
                    value={shodanQuery}
                    onChange={(e) => setShodanQuery(e.target.value)}
                    onKeyPress={(e) => e.key === "Enter" && searchShodan()}
                    data-testid="shodan-search-input"
                  />
                  <button
                    className="cyber-btn"
                    onClick={searchShodan}
                    disabled={shodanLoading}
                    data-testid="shodan-search-btn"
                  >
                    {shodanLoading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                  </button>
                </div>
                <div className="text-xs text-gray-500 space-y-1">
                  <p className="text-yellow-400">⚠ Requiere créditos de Shodan</p>
                  <p className="text-cyan-400">• vuln:CVE-2024 - Buscar por CVE</p>
                  <p className="text-cyan-400">• port:3389 country:US - RDP en USA</p>
                </div>
              </div>

              {/* CVE Search */}
              <div className="cyber-panel p-5">
                <div className="panel-title mb-4">
                  <div className="panel-title-icon">
                    <Bug size={14} color="#ff0044" />
                  </div>
                  BUSCAR POR CVE
                </div>
                <div className="flex gap-3 mb-4">
                  <input
                    type="text"
                    className="cyber-input flex-1"
                    placeholder="CVE-2024-XXXX o CVE-2023-XXXX"
                    value={cveSearch}
                    onChange={(e) => setCveSearch(e.target.value)}
                    onKeyPress={(e) => e.key === "Enter" && searchVulnerableSystems()}
                    data-testid="cve-search-input"
                  />
                  <button
                    className="cyber-btn danger"
                    onClick={searchVulnerableSystems}
                    disabled={shodanLoading}
                    data-testid="cve-search-btn"
                  >
                    {shodanLoading ? <Loader2 size={16} className="animate-spin" /> : <AlertTriangle size={16} />}
                  </button>
                </div>
                <div className="text-xs text-gray-500 space-y-1">
                  <p>CVEs populares recientes:</p>
                  <p className="text-red-400">• CVE-2024-3400 - PAN-OS RCE</p>
                  <p className="text-red-400">• CVE-2024-21887 - Ivanti Connect</p>
                  <p className="text-red-400">• CVE-2023-34362 - MOVEit Transfer</p>
                </div>
              </div>
            </div>

            {/* Results Table */}
            {(shodanResults.length > 0 || cveResults.length > 0) && (
              <div className="cyber-panel p-5">
                <div className="panel-title mb-4">
                  <div className="panel-title-icon">
                    <Server size={14} color="#00f0ff" />
                  </div>
                  DISPOSITIVOS CON VULNERABILIDADES ({shodanTotal.toLocaleString()} encontrados)
                </div>
                <div className="overflow-x-auto max-h-96">
                  <table className="infra-table">
                    <thead>
                      <tr>
                        <th>IP</th>
                        <th>Puerto</th>
                        <th>País/Ciudad</th>
                        <th>Organización</th>
                        <th>Producto</th>
                        <th>Vulnerabilidades</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(shodanResults.length > 0 ? shodanResults : cveResults).map((device, idx) => (
                        <tr key={idx}>
                          <td style={{ color: "#00f0ff", fontFamily: "JetBrains Mono" }}>{device.ip}</td>
                          <td>{device.port}</td>
                          <td>
                            <div>{device.country}</div>
                            <div className="text-xs text-gray-500">{device.city}</div>
                          </td>
                          <td className="text-xs">{device.org || 'N/A'}</td>
                          <td>
                            <div>{device.product || 'Unknown'}</div>
                            <div className="text-xs text-gray-500">{device.version}</div>
                          </td>
                          <td>
                            {device.vulnerabilities && device.vulnerabilities.length > 0 ? (
                              <div className="space-y-1">
                                {device.vulnerabilities.slice(0, 3).map((v, i) => (
                                  <span key={i} className="vuln-score critical text-xs mr-1">
                                    {v.cve}
                                  </span>
                                ))}
                                {device.vulnerabilities.length > 3 && (
                                  <span className="text-xs text-gray-400">+{device.vulnerabilities.length - 3} más</span>
                                )}
                              </div>
                            ) : (
                              <span className="text-gray-500 text-xs">-</span>
                            )}
                          </td>
                          <td>
                            <button
                              className="cyber-btn text-xs py-1 px-2"
                              onClick={() => getHostDetails(device.ip)}
                            >
                              Detalles
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Host Details Modal */}
            {hostDetails && (
              <div className="cyber-panel p-5 border-2 border-cyan-500">
                <div className="flex justify-between items-center mb-4">
                  <div className="panel-title">
                    <div className="panel-title-icon">
                      <Target size={14} color="#ff0044" />
                    </div>
                    DETALLES DEL HOST: {hostDetails.ip}
                  </div>
                  <button
                    className="cyber-btn danger text-xs"
                    onClick={() => setHostDetails(null)}
                  >
                    CERRAR
                  </button>
                </div>
                
                <div className="grid grid-cols-3 gap-4 mb-4">
                  <div className="bg-black/30 p-3 rounded">
                    <div className="text-xs text-gray-400">Ubicación</div>
                    <div className="text-cyan-400">{hostDetails.country}, {hostDetails.city}</div>
                    <div className="text-xs text-gray-500">Lat: {hostDetails.latitude}, Lng: {hostDetails.longitude}</div>
                  </div>
                  <div className="bg-black/30 p-3 rounded">
                    <div className="text-xs text-gray-400">Organización</div>
                    <div className="text-cyan-400">{hostDetails.org}</div>
                    <div className="text-xs text-gray-500">ISP: {hostDetails.isp}</div>
                  </div>
                  <div className="bg-black/30 p-3 rounded">
                    <div className="text-xs text-gray-400">Sistema</div>
                    <div className="text-cyan-400">{hostDetails.os || 'Unknown'}</div>
                    <div className="text-xs text-gray-500">Puertos: {hostDetails.ports?.join(', ')}</div>
                  </div>
                </div>

                {/* Vulnerabilities */}
                {hostDetails.vulnerabilities && hostDetails.vulnerabilities.length > 0 && (
                  <div className="mb-4">
                    <div className="text-sm font-bold text-red-400 mb-2">
                      VULNERABILIDADES DETECTADAS ({hostDetails.vuln_count})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {hostDetails.vulnerabilities.map((v, i) => (
                        <span key={i} className="vuln-score critical">
                          {v.cve}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Services */}
                {hostDetails.services && hostDetails.services.length > 0 && (
                  <div>
                    <div className="text-sm font-bold text-cyan-400 mb-2">SERVICIOS EXPUESTOS</div>
                    <div className="space-y-2">
                      {hostDetails.services.map((s, i) => (
                        <div key={i} className="bg-black/30 p-2 rounded">
                          <div className="flex justify-between">
                            <span className="text-cyan-400">Puerto {s.port}/{s.protocol}</span>
                            <span className="text-gray-400">{s.product} {s.version}</span>
                          </div>
                          {s.banner && (
                            <pre className="text-xs text-gray-500 mt-1 overflow-x-auto">{s.banner}</pre>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Map with vulnerable hosts */}
            {(shodanResults.length > 0 || cveResults.length > 0) && (
              <div className="cyber-panel">
                <div className="panel-header">
                  <div className="panel-title">
                    <div className="panel-title-icon">
                      <GlobeIcon size={14} color="#00f0ff" />
                    </div>
                    MAPA DE DISPOSITIVOS VULNERABLES
                  </div>
                </div>
                <div style={{ height: "400px" }}>
                  <MapContainer
                    center={[20, 0]}
                    zoom={2}
                    style={{ height: "100%", width: "100%" }}
                    scrollWheelZoom={true}
                  >
                    <TileLayer
                      url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                      attribution='&copy; <a href="https://carto.com/">CARTO</a>'
                    />
                    {(shodanResults.length > 0 ? shodanResults : cveResults)
                      .filter(d => d.latitude && d.longitude)
                      .map((device, idx) => (
                        <Marker 
                          key={idx} 
                          position={[device.latitude, device.longitude]}
                        >
                          <Popup>
                            <div className="text-black">
                              <strong>{device.ip}</strong><br />
                              {device.country}, {device.city}<br />
                              Puerto: {device.port}<br />
                              Org: {device.org}<br />
                              {device.vulnerabilities?.length > 0 && (
                                <span className="text-red-600">
                                  Vulns: {device.vulnerabilities.length}
                                </span>
                              )}
                            </div>
                          </Popup>
                        </Marker>
                      ))}
                  </MapContainer>
                </div>
              </div>
            )}

            {/* Warning */}
            <div className="cyber-panel p-4 border-l-4 border-red-500">
              <div className="flex items-center gap-3">
                <AlertTriangle size={24} color="#ff0044" />
                <div>
                  <h4 style={{ color: "#ff0044", fontFamily: "Orbitron" }}>ADVERTENCIA LEGAL</h4>
                  <p className="text-xs text-gray-400 mt-1">
                    Esta herramienta utiliza datos reales de Shodan.io. El acceso no autorizado a sistemas informáticos es ilegal.
                    Use esta información solo para propósitos de investigación, defensa y educación en ciberseguridad.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Infrastructure Section */}
        {activeSection === "infrastructure" && (
          <div className="space-y-5" data-testid="infrastructure-section">
            <h2 className="section-title">BÚSQUEDA DE INFRAESTRUCTURA (TIPO SHODAN)</h2>
            
            <div className="cyber-panel p-5">
              <div className="flex gap-4 mb-5">
                <input
                  type="text"
                  className="cyber-input flex-1"
                  placeholder="Buscar dispositivos expuestos (ej: webcam, router, server)..."
                  value={infraQuery}
                  onChange={(e) => setInfraQuery(e.target.value)}
                  onKeyPress={(e) => e.key === "Enter" && searchInfrastructure()}
                  data-testid="infra-search-input"
                />
                <button
                  className="cyber-btn"
                  onClick={searchInfrastructure}
                  disabled={isLoading}
                  data-testid="infra-search-btn"
                >
                  {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                  <span className="ml-2">BUSCAR</span>
                </button>
              </div>

              {infraResults.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="infra-table">
                    <thead>
                      <tr>
                        <th>IP</th>
                        <th>País</th>
                        <th>Puertos</th>
                        <th>Servicios</th>
                        <th>OS</th>
                        <th>Vulnerabilidad</th>
                      </tr>
                    </thead>
                    <tbody>
                      {infraResults.map((device, idx) => (
                        <tr key={idx}>
                          <td style={{ color: "#00f0ff", fontFamily: "JetBrains Mono" }}>{device.ip}</td>
                          <td>{device.country}</td>
                          <td>{device.ports.join(", ")}</td>
                          <td>{device.services.join(", ")}</td>
                          <td>{device.os}</td>
                          <td>
                            <span className={`vuln-score ${getVulnClass(device.vulnerability_score)}`}>
                              {device.vulnerability_score}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {infraResults.length === 0 && !isLoading && (
                <div className="text-center text-gray-500 py-10">
                  <Server size={48} className="mx-auto mb-4 opacity-30" />
                  <p>Ingresa un término de búsqueda para encontrar dispositivos expuestos</p>
                  <p className="text-xs mt-2">Esta es una simulación educativa</p>
                </div>
              )}
            </div>

            {/* Warning */}
            <div className="cyber-panel p-4 border-l-4 border-yellow-500">
              <div className="flex items-center gap-3">
                <AlertTriangle size={24} color="#ffcc00" />
                <div>
                  <h4 style={{ color: "#ffcc00", fontFamily: "Orbitron" }}>AVISO EDUCATIVO</h4>
                  <p className="text-xs text-gray-400 mt-1">
                    Esta herramienta es una simulación con fines educativos. Los datos mostrados son ficticios.
                    No realice búsquedas reales de infraestructura sin autorización apropiada.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="p-5 border-t border-cyan-500/20 text-center">
        <p className="text-xs text-gray-500">
          CYBER INTEL HUB © 2026 | Centro Global de Inteligencia de Ciberseguridad | Solo para uso educativo
        </p>
      </footer>
    </div>
  );
}

export default App;
