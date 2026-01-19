import requests
import sys
import json
import io
from datetime import datetime

class DataVizDialogueAPITester:
    def __init__(self, base_url="https://dataviz-dialogue.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.created_datasources = []

    def run_test(self, name, method, endpoint, expected_status, data=None, files=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}" if endpoint else self.api_url
        headers = {'Content-Type': 'application/json'} if not files else {}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                if files:
                    response = requests.post(url, data=data, files=files)
                else:
                    response = requests.post(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return success, response.json()
                except:
                    return success, response.text
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    print(f"Response: {response.json()}")
                except:
                    print(f"Response: {response.text}")

            return success, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_root_endpoint(self):
        """Test root API endpoint"""
        success, response = self.run_test(
            "Root API Endpoint",
            "GET",
            "",
            200
        )
        return success

    def test_connection_testing(self):
        """Test database connection testing endpoint"""
        # Test with invalid connection (should return success: false)
        success, response = self.run_test(
            "Database Connection Test (Invalid)",
            "POST",
            "datasources/test-connection",
            200,
            data={
                "type": "postgresql",
                "connection_string": "postgresql://invalid:invalid@invalid:5432/invalid"
            }
        )
        
        if success and isinstance(response, dict):
            if response.get('success') == False:
                print("✅ Correctly identified invalid connection")
                return True
            else:
                print("❌ Should have failed for invalid connection")
                return False
        return success

    def test_file_upload(self):
        """Test file upload functionality"""
        # Create a simple CSV content
        csv_content = "name,age,city\nJohn,25,NYC\nJane,30,LA\nBob,35,Chicago"
        csv_file = io.BytesIO(csv_content.encode())
        
        success, response = self.run_test(
            "File Upload (CSV)",
            "POST",
            "datasources/upload",
            200,
            data={"name": "Test CSV Data"},
            files={"file": ("test.csv", csv_file, "text/csv")}
        )
        
        if success and isinstance(response, dict) and response.get('id'):
            self.created_datasources.append(response['id'])
            print(f"✅ Created datasource with ID: {response['id']}")
            return True
        return success

    def test_create_database_datasource(self):
        """Test creating database datasource"""
        success, response = self.run_test(
            "Create Database Datasource",
            "POST",
            "datasources",
            200,
            data={
                "name": "Test PostgreSQL DB",
                "type": "postgresql",
                "connection_string": "postgresql://user:pass@localhost:5432/testdb"
            }
        )
        
        if success and isinstance(response, dict) and response.get('id'):
            self.created_datasources.append(response['id'])
            print(f"✅ Created datasource with ID: {response['id']}")
            return True
        return success

    def test_list_datasources(self):
        """Test listing datasources"""
        success, response = self.run_test(
            "List Datasources",
            "GET",
            "datasources",
            200
        )
        
        if success and isinstance(response, list):
            print(f"✅ Found {len(response)} datasources")
            return True
        return success

    def test_data_preview(self):
        """Test data preview for uploaded file"""
        if not self.created_datasources:
            print("⚠️ No datasources available for preview test")
            return False
            
        # Use the first created datasource (should be the CSV)
        datasource_id = self.created_datasources[0]
        success, response = self.run_test(
            "Data Preview",
            "GET",
            f"datasources/{datasource_id}/preview?limit=5",
            200
        )
        
        if success and isinstance(response, dict):
            if 'columns' in response and 'data' in response:
                print(f"✅ Preview shows {len(response.get('columns', []))} columns and {len(response.get('data', []))} rows")
                return True
        return success

    def test_chat_functionality(self):
        """Test chat functionality"""
        if not self.created_datasources:
            print("⚠️ No datasources available for chat test")
            return False
            
        datasource_id = self.created_datasources[0]
        success, response = self.run_test(
            "Chat Message",
            "POST",
            "chat",
            200,
            data={
                "datasource_id": datasource_id,
                "message": "Show me the first 3 rows of data"
            }
        )
        
        if success and isinstance(response, dict):
            if 'content' in response and 'role' in response:
                print(f"✅ Chat response received from {response.get('role')}")
                return True
        return success

    def test_chat_history(self):
        """Test chat history retrieval"""
        if not self.created_datasources:
            print("⚠️ No datasources available for chat history test")
            return False
            
        datasource_id = self.created_datasources[0]
        success, response = self.run_test(
            "Chat History",
            "GET",
            f"chat/history/{datasource_id}",
            200
        )
        
        if success and isinstance(response, list):
            print(f"✅ Found {len(response)} chat messages in history")
            return True
        return success

    def test_delete_datasource(self):
        """Test datasource deletion"""
        if not self.created_datasources:
            print("⚠️ No datasources available for deletion test")
            return True  # Skip if no datasources
            
        datasource_id = self.created_datasources[0]
        success, response = self.run_test(
            "Delete Datasource",
            "DELETE",
            f"datasources/{datasource_id}",
            200
        )
        
        if success:
            self.created_datasources.remove(datasource_id)
            print("✅ Datasource deleted successfully")
        return success

    def cleanup_remaining_datasources(self):
        """Clean up any remaining test datasources"""
        for datasource_id in self.created_datasources[:]:
            try:
                url = f"{self.api_url}/datasources/{datasource_id}"
                response = requests.delete(url)
                if response.status_code == 200:
                    print(f"🧹 Cleaned up datasource: {datasource_id}")
                    self.created_datasources.remove(datasource_id)
            except:
                pass

def main():
    print("🚀 Starting DataViz Dialogue API Tests")
    print("=" * 50)
    
    tester = DataVizDialogueAPITester()
    
    # Run all tests
    tests = [
        tester.test_root_endpoint,
        tester.test_connection_testing,
        tester.test_file_upload,
        tester.test_create_database_datasource,
        tester.test_list_datasources,
        tester.test_data_preview,
        tester.test_chat_functionality,
        tester.test_chat_history,
        tester.test_delete_datasource
    ]
    
    failed_tests = []
    
    for test in tests:
        try:
            if not test():
                failed_tests.append(test.__name__)
        except Exception as e:
            print(f"❌ {test.__name__} failed with exception: {str(e)}")
            failed_tests.append(test.__name__)
    
    # Cleanup
    tester.cleanup_remaining_datasources()
    
    # Print results
    print("\n" + "=" * 50)
    print(f"📊 Test Results: {tester.tests_passed}/{tester.tests_run} passed")
    
    if failed_tests:
        print(f"❌ Failed tests: {', '.join(failed_tests)}")
        return 1
    else:
        print("✅ All tests passed!")
        return 0

if __name__ == "__main__":
    sys.exit(main())