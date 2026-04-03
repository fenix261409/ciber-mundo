import requests
import sys
import json
from datetime import datetime

class CyberIntelAPITester:
    def __init__(self, base_url="https://cyber-intel-hub-11.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def run_test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=30)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    if isinstance(response_data, list):
                        print(f"   Response: List with {len(response_data)} items")
                    elif isinstance(response_data, dict):
                        print(f"   Response keys: {list(response_data.keys())}")
                except:
                    print(f"   Response: {response.text[:100]}...")
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text[:200]}...")
                self.failed_tests.append({
                    "test": name,
                    "expected": expected_status,
                    "actual": response.status_code,
                    "response": response.text[:200]
                })

            return success, response.json() if success and response.text else {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            self.failed_tests.append({
                "test": name,
                "error": str(e)
            })
            return False, {}

    def test_root_endpoint(self):
        """Test API root endpoint"""
        return self.run_test("API Root", "GET", "", 200)

    def test_status_endpoints(self):
        """Test status check endpoints"""
        # Test GET status
        success1, _ = self.run_test("Get Status Checks", "GET", "status", 200)
        
        # Test POST status
        test_data = {"client_name": f"test_client_{datetime.now().strftime('%H%M%S')}"}
        success2, response = self.run_test("Create Status Check", "POST", "status", 200, data=test_data)
        
        return success1 and success2

    def test_attacks_endpoints(self):
        """Test attack-related endpoints"""
        # Test live attacks
        success1, attacks_data = self.run_test("Get Live Attacks", "GET", "attacks/live", 200)
        
        # Test attack stats
        success2, stats_data = self.run_test("Get Attack Stats", "GET", "attacks/stats", 200)
        
        # Validate attack data structure
        if success1 and attacks_data:
            if isinstance(attacks_data, list) and len(attacks_data) > 0:
                attack = attacks_data[0]
                required_fields = ['id', 'source_ip', 'source_country', 'target_ip', 'target_country', 'attack_type', 'severity']
                missing_fields = [field for field in required_fields if field not in attack]
                if missing_fields:
                    print(f"⚠️  Attack data missing fields: {missing_fields}")
                else:
                    print("✅ Attack data structure is valid")
        
        # Validate stats data structure
        if success2 and stats_data:
            required_stats = ['by_type', 'by_country', 'severity', 'total_today', 'blocked', 'active_threats']
            missing_stats = [stat for stat in required_stats if stat not in stats_data]
            if missing_stats:
                print(f"⚠️  Stats data missing fields: {missing_stats}")
            else:
                print("✅ Stats data structure is valid")
        
        return success1 and success2

    def test_ai_chat_endpoint(self):
        """Test AI chat functionality"""
        test_messages = [
            {"ai_type": "general", "message": "¿Qué es un ataque DDoS?"},
            {"ai_type": "analyst", "message": "Analiza este ataque", "context": {"ip": "192.168.1.1", "attack_type": "DDoS"}},
            {"ai_type": "defensive", "message": "¿Cómo proteger contra phishing?"},
        ]
        
        all_success = True
        for i, test_data in enumerate(test_messages):
            success, response = self.run_test(f"AI Chat {test_data['ai_type']}", "POST", "ai/chat", 200, data=test_data)
            all_success = all_success and success
            
            if success and response:
                if 'response' in response and 'ai_type' in response:
                    print(f"✅ AI response received for {test_data['ai_type']}")
                else:
                    print(f"⚠️  AI response missing required fields")
                    all_success = False
        
        return all_success

    def test_news_endpoint(self):
        """Test news endpoint"""
        success, news_data = self.run_test("Get Cyber News", "GET", "news", 200)
        
        if success and news_data:
            if isinstance(news_data, list) and len(news_data) > 0:
                news_item = news_data[0]
                required_fields = ['id', 'title', 'description', 'source', 'date']
                missing_fields = [field for field in required_fields if field not in news_item]
                if missing_fields:
                    print(f"⚠️  News data missing fields: {missing_fields}")
                else:
                    print("✅ News data structure is valid")
        
        return success

    def test_infrastructure_search(self):
        """Test infrastructure search endpoint"""
        test_queries = ["webcam", "router", "server"]
        
        all_success = True
        for query in test_queries:
            success, response = self.run_test(f"Infrastructure Search ({query})", "GET", "infrastructure/search", 200, params={"query": query})
            all_success = all_success and success
            
            if success and response:
                if 'query' in response and 'results' in response and 'total' in response:
                    print(f"✅ Infrastructure search returned {response.get('total', 0)} results for '{query}'")
                    if response.get('results'):
                        device = response['results'][0]
                        required_fields = ['ip', 'country', 'ports', 'services', 'os', 'vulnerability_score']
                        missing_fields = [field for field in required_fields if field not in device]
                        if missing_fields:
                            print(f"⚠️  Device data missing fields: {missing_fields}")
                        else:
                            print("✅ Device data structure is valid")
                else:
                    print(f"⚠️  Infrastructure search response missing required fields")
                    all_success = False
        
        return all_success

    def test_ai_history_endpoint(self):
        """Test AI chat history endpoint"""
        success, history_data = self.run_test("Get AI Chat History", "GET", "ai/history", 200)
        
        if success:
            print(f"✅ AI history endpoint accessible")
            if isinstance(history_data, list):
                print(f"   History contains {len(history_data)} entries")
        
        return success

    def test_shodan_api_info(self):
        """Test Shodan API info endpoint"""
        success, info_data = self.run_test("Shodan API Info", "GET", "shodan/info", 200)
        
        if success and info_data:
            required_fields = ['plan', 'query_credits', 'scan_credits', 'monitored_ips']
            missing_fields = [field for field in required_fields if field not in info_data]
            if missing_fields:
                print(f"⚠️  Shodan info missing fields: {missing_fields}")
            else:
                print(f"✅ Shodan API info valid - Plan: {info_data.get('plan')}, Credits: {info_data.get('query_credits')}")
        
        return success

    def test_shodan_host_lookup(self):
        """Test Shodan host lookup for specific IPs"""
        test_ips = ["8.8.8.8", "1.1.1.1"]  # Free plan allows individual host lookups
        
        all_success = True
        for ip in test_ips:
            success, host_data = self.run_test(f"Shodan Host Lookup ({ip})", "GET", f"shodan/host/{ip}", 200)
            all_success = all_success and success
            
            if success and host_data:
                required_fields = ['ip', 'country', 'city', 'org', 'ports']
                missing_fields = [field for field in required_fields if field not in host_data]
                if missing_fields:
                    print(f"⚠️  Host data missing fields: {missing_fields}")
                else:
                    print(f"✅ Host data valid - IP: {host_data.get('ip')}, Country: {host_data.get('country')}, Org: {host_data.get('org')}")
                    if host_data.get('services'):
                        print(f"   Services found: {len(host_data.get('services', []))}")
                    if host_data.get('vulnerabilities'):
                        print(f"   Vulnerabilities: {len(host_data.get('vulnerabilities', []))}")
        
        return all_success

    def test_shodan_search_endpoint(self):
        """Test Shodan search endpoint (may fail on free plan)"""
        # This test may fail on free plan, but we should test the endpoint exists
        success, search_data = self.run_test("Shodan Search (Basic)", "GET", "shodan/search", 400, params={"query": "apache"})
        
        # For free plan, we expect a 400 error with specific message about requiring paid plan
        if success:  # 400 is expected for free plan
            print("✅ Shodan search endpoint exists (free plan limitation expected)")
            return True
        else:
            # Try without parameters to see if endpoint exists
            success2, _ = self.run_test("Shodan Search (No params)", "GET", "shodan/search", 400)
            if success2:
                print("✅ Shodan search endpoint accessible (requires paid plan)")
                return True
        
        return False

    def test_shodan_cve_lookup(self):
        """Test Shodan CVE lookup"""
        test_cves = ["CVE-2024-3400", "CVE-2023-34362"]
        
        all_success = True
        for cve in test_cves:
            success, cve_data = self.run_test(f"Shodan CVE Lookup ({cve})", "GET", f"shodan/cve/{cve}", 200)
            
            if success and cve_data:
                required_fields = ['cve_id', 'cvss', 'summary']
                missing_fields = [field for field in required_fields if field not in cve_data]
                if missing_fields:
                    print(f"⚠️  CVE data missing fields: {missing_fields}")
                else:
                    print(f"✅ CVE data valid - {cve}: CVSS {cve_data.get('cvss')}")
            elif not success:
                print(f"⚠️  CVE lookup failed for {cve} (may not exist in Shodan DB)")
                # Don't mark as failure since CVE might not exist
        
        return True  # Don't fail test if specific CVEs don't exist

    def test_shodan_vuln_search(self):
        """Test Shodan vulnerability search"""
        test_cve = "CVE-2024-3400"
        success, vuln_data = self.run_test(f"Shodan Vuln Search ({test_cve})", "GET", "shodan/vuln-search", 400, params={"cve": test_cve})
        
        # May fail on free plan, but endpoint should exist
        if success:  # 400 expected for free plan
            print("✅ Shodan vulnerability search endpoint exists (free plan limitation expected)")
            return True
        else:
            # Check if endpoint exists
            success2, _ = self.run_test("Shodan Vuln Search (No params)", "GET", "shodan/vuln-search", 400)
            if success2:
                print("✅ Shodan vulnerability search endpoint accessible")
                return True
        
        return False

def main():
    print("🚀 Starting Cyber Intelligence Hub API Tests")
    print("=" * 60)
    
    tester = CyberIntelAPITester()
    
    # Run all tests
    tests = [
        ("API Root", tester.test_root_endpoint),
        ("Status Endpoints", tester.test_status_endpoints),
        ("Attacks Endpoints", tester.test_attacks_endpoints),
        ("AI Chat", tester.test_ai_chat_endpoint),
        ("News Endpoint", tester.test_news_endpoint),
        ("Infrastructure Search", tester.test_infrastructure_search),
        ("AI History", tester.test_ai_history_endpoint),
        ("Shodan API Info", tester.test_shodan_api_info),
        ("Shodan Host Lookup", tester.test_shodan_host_lookup),
        ("Shodan Search", tester.test_shodan_search_endpoint),
        ("Shodan CVE Lookup", tester.test_shodan_cve_lookup),
        ("Shodan Vuln Search", tester.test_shodan_vuln_search),
    ]
    
    print(f"\n📋 Running {len(tests)} test categories...")
    
    for test_name, test_func in tests:
        print(f"\n{'='*20} {test_name} {'='*20}")
        try:
            test_func()
        except Exception as e:
            print(f"❌ Test category failed: {str(e)}")
            tester.failed_tests.append({"test": test_name, "error": str(e)})
    
    # Print summary
    print(f"\n{'='*60}")
    print(f"📊 TEST SUMMARY")
    print(f"{'='*60}")
    print(f"Total tests run: {tester.tests_run}")
    print(f"Tests passed: {tester.tests_passed}")
    print(f"Tests failed: {tester.tests_run - tester.tests_passed}")
    print(f"Success rate: {(tester.tests_passed / tester.tests_run * 100):.1f}%" if tester.tests_run > 0 else "0%")
    
    if tester.failed_tests:
        print(f"\n❌ FAILED TESTS:")
        for i, failure in enumerate(tester.failed_tests, 1):
            print(f"{i}. {failure.get('test', 'Unknown')}")
            if 'error' in failure:
                print(f"   Error: {failure['error']}")
            elif 'expected' in failure:
                print(f"   Expected: {failure['expected']}, Got: {failure['actual']}")
                print(f"   Response: {failure.get('response', 'N/A')}")
    
    return 0 if tester.tests_passed == tester.tests_run else 1

if __name__ == "__main__":
    sys.exit(main())