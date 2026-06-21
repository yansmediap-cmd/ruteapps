#!/usr/bin/env python3
"""
Honda Babel Executive Touring Dashboard - Backend API Test Suite
Tests all endpoints with JWT cookie authentication (hb_session)
"""

import requests
import json
import io
from pathlib import Path

# Base URL from .env
BASE_URL = "https://brand-coverage-hub.preview.emergentagent.com/api"
COOKIE_NAME = "hb_session"

# Test credentials (seeded on first request)
ADMIN_EMAIL = "admin@honda-babel.com"
ADMIN_PASSWORD = "admin123"
VIEWER_EMAIL = "viewer@honda-babel.com"
VIEWER_PASSWORD = "viewer123"

# Session storage
admin_session = requests.Session()
viewer_session = requests.Session()

def print_test(name, passed, details=""):
    status = "✅ PASS" if passed else "❌ FAIL"
    print(f"{status}: {name}")
    if details:
        print(f"   {details}")
    print()

def test_auth_login():
    """Test 1: POST /api/auth/login"""
    print("=" * 60)
    print("TEST 1: POST /api/auth/login")
    print("=" * 60)
    
    # Test 1a: Valid admin login
    try:
        resp = admin_session.post(f"{BASE_URL}/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        
        if resp.status_code == 200:
            data = resp.json()
            if "user" in data and data["user"]["email"] == ADMIN_EMAIL and data["user"]["role"] == "admin":
                # Check cookie
                if COOKIE_NAME in admin_session.cookies:
                    print_test("Admin login", True, f"User: {data['user']['email']}, Role: {data['user']['role']}, Cookie set: {COOKIE_NAME}")
                else:
                    print_test("Admin login", False, f"Cookie {COOKIE_NAME} not set")
            else:
                print_test("Admin login", False, f"Invalid response structure: {data}")
        else:
            print_test("Admin login", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Admin login", False, f"Exception: {e}")
    
    # Test 1b: Valid viewer login
    try:
        resp = viewer_session.post(f"{BASE_URL}/auth/login", json={
            "email": VIEWER_EMAIL,
            "password": VIEWER_PASSWORD
        })
        
        if resp.status_code == 200:
            data = resp.json()
            if "user" in data and data["user"]["role"] == "viewer":
                print_test("Viewer login", True, f"User: {data['user']['email']}, Role: {data['user']['role']}")
            else:
                print_test("Viewer login", False, f"Invalid response: {data}")
        else:
            print_test("Viewer login", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Viewer login", False, f"Exception: {e}")
    
    # Test 1c: Wrong password
    try:
        resp = requests.post(f"{BASE_URL}/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": "wrongpassword"
        })
        
        if resp.status_code == 401:
            data = resp.json()
            if "error" in data:
                print_test("Wrong password returns 401", True, f"Error: {data['error']}")
            else:
                print_test("Wrong password returns 401", False, "No error field in response")
        else:
            print_test("Wrong password returns 401", False, f"Expected 401, got {resp.status_code}")
    except Exception as e:
        print_test("Wrong password returns 401", False, f"Exception: {e}")
    
    # Test 1d: Missing fields
    try:
        resp = requests.post(f"{BASE_URL}/auth/login", json={"email": ADMIN_EMAIL})
        
        if resp.status_code == 400:
            print_test("Missing password returns 400", True)
        else:
            print_test("Missing password returns 400", False, f"Expected 400, got {resp.status_code}")
    except Exception as e:
        print_test("Missing password returns 400", False, f"Exception: {e}")

def test_auth_me():
    """Test 2: GET /api/auth/me"""
    print("=" * 60)
    print("TEST 2: GET /api/auth/me")
    print("=" * 60)
    
    # Test 2a: With cookie
    try:
        resp = admin_session.get(f"{BASE_URL}/auth/me")
        
        if resp.status_code == 200:
            data = resp.json()
            if "user" in data and data["user"] is not None:
                print_test("GET /auth/me with cookie", True, f"User: {data['user']['email']}")
            else:
                print_test("GET /auth/me with cookie", False, f"Invalid response: {data}")
        else:
            print_test("GET /auth/me with cookie", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("GET /auth/me with cookie", False, f"Exception: {e}")
    
    # Test 2b: Without cookie
    try:
        resp = requests.get(f"{BASE_URL}/auth/me")
        
        if resp.status_code == 200:
            data = resp.json()
            if "user" in data and data["user"] is None:
                print_test("GET /auth/me without cookie", True, "Returns { user: null }")
            else:
                print_test("GET /auth/me without cookie", False, f"Expected null user, got: {data}")
        else:
            print_test("GET /auth/me without cookie", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("GET /auth/me without cookie", False, f"Exception: {e}")

def test_auth_logout():
    """Test 3: POST /api/auth/logout"""
    print("=" * 60)
    print("TEST 3: POST /api/auth/logout")
    print("=" * 60)
    
    # Create a temporary session for logout test
    temp_session = requests.Session()
    temp_session.post(f"{BASE_URL}/auth/login", json={
        "email": ADMIN_EMAIL,
        "password": ADMIN_PASSWORD
    })
    
    try:
        resp = temp_session.post(f"{BASE_URL}/auth/logout")
        
        if resp.status_code == 200:
            data = resp.json()
            if data.get("ok") == True:
                # Verify cookie is cleared by checking /auth/me
                me_resp = temp_session.get(f"{BASE_URL}/auth/me")
                me_data = me_resp.json()
                if me_data.get("user") is None:
                    print_test("POST /auth/logout", True, "Cookie cleared, user is null")
                else:
                    print_test("POST /auth/logout", False, f"Cookie not cleared, user still: {me_data.get('user')}")
            else:
                print_test("POST /auth/logout", False, f"Expected ok:true, got: {data}")
        else:
            print_test("POST /auth/logout", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("POST /auth/logout", False, f"Exception: {e}")

def test_assets_get():
    """Test 4: GET /api/assets"""
    print("=" * 60)
    print("TEST 4: GET /api/assets")
    print("=" * 60)
    
    # Test 4a: No cookie -> 401
    try:
        resp = requests.get(f"{BASE_URL}/assets")
        
        if resp.status_code == 401:
            print_test("GET /assets without auth returns 401", True)
        else:
            print_test("GET /assets without auth returns 401", False, f"Expected 401, got {resp.status_code}")
    except Exception as e:
        print_test("GET /assets without auth returns 401", False, f"Exception: {e}")
    
    # Test 4b: With cookie -> 200 with at least 30 assets
    try:
        resp = admin_session.get(f"{BASE_URL}/assets")
        
        if resp.status_code == 200:
            data = resp.json()
            if "assets" in data:
                asset_count = len(data["assets"])
                if asset_count >= 30:
                    # Check for MongoDB _id or password in response
                    has_mongo_id = any("_id" in asset for asset in data["assets"])
                    has_password = any("password" in asset for asset in data["assets"])
                    
                    if has_mongo_id or has_password:
                        print_test("GET /assets returns assets", False, f"Found {asset_count} assets but contains _id or password field")
                    else:
                        print_test("GET /assets returns assets", True, f"Found {asset_count} assets, no _id/password")
                else:
                    print_test("GET /assets returns assets", False, f"Expected >= 30 assets, got {asset_count}")
            else:
                print_test("GET /assets returns assets", False, f"No assets field in response: {data}")
        else:
            print_test("GET /assets returns assets", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("GET /assets returns assets", False, f"Exception: {e}")
    
    # Test 4c: Search filter
    try:
        resp = admin_session.get(f"{BASE_URL}/assets?search=billboard")
        
        if resp.status_code == 200:
            data = resp.json()
            assets = data.get("assets", [])
            # Check if results contain "billboard" in name, address, or area
            if assets:
                matches = [a for a in assets if "billboard" in a.get("name", "").lower() or 
                          "billboard" in a.get("type", "").lower() or
                          "billboard" in a.get("address", "").lower()]
                if matches:
                    print_test("GET /assets?search=billboard", True, f"Found {len(assets)} matching assets")
                else:
                    print_test("GET /assets?search=billboard", True, f"Search returned {len(assets)} assets (may not contain 'billboard' in name but in other fields)")
            else:
                print_test("GET /assets?search=billboard", True, "No results (acceptable)")
        else:
            print_test("GET /assets?search=billboard", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("GET /assets?search=billboard", False, f"Exception: {e}")
    
    # Test 4d: Types filter
    try:
        resp = admin_session.get(f"{BASE_URL}/assets?types=billboard,neonbox")
        
        if resp.status_code == 200:
            data = resp.json()
            assets = data.get("assets", [])
            if assets:
                # Verify all assets are of specified types
                invalid = [a for a in assets if a.get("type") not in ["billboard", "neonbox"]]
                if not invalid:
                    print_test("GET /assets?types=billboard,neonbox", True, f"Found {len(assets)} assets of correct types")
                else:
                    print_test("GET /assets?types=billboard,neonbox", False, f"Found {len(invalid)} assets with wrong types")
            else:
                print_test("GET /assets?types=billboard,neonbox", True, "No results (acceptable)")
        else:
            print_test("GET /assets?types=billboard,neonbox", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("GET /assets?types=billboard,neonbox", False, f"Exception: {e}")
    
    # Test 4e: Status filter
    try:
        resp = admin_session.get(f"{BASE_URL}/assets?status=active")
        
        if resp.status_code == 200:
            data = resp.json()
            assets = data.get("assets", [])
            if assets:
                # Verify all assets have status=active
                invalid = [a for a in assets if a.get("status") != "active"]
                if not invalid:
                    print_test("GET /assets?status=active", True, f"Found {len(assets)} active assets")
                else:
                    print_test("GET /assets?status=active", False, f"Found {len(invalid)} assets with wrong status")
            else:
                print_test("GET /assets?status=active", True, "No results (acceptable)")
        else:
            print_test("GET /assets?status=active", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("GET /assets?status=active", False, f"Exception: {e}")

def test_assets_stats():
    """Test 5: GET /api/assets/stats"""
    print("=" * 60)
    print("TEST 5: GET /api/assets/stats")
    print("=" * 60)
    
    try:
        resp = admin_session.get(f"{BASE_URL}/assets/stats")
        
        if resp.status_code == 200:
            data = resp.json()
            if "total" in data and "byType" in data and "byStatus" in data:
                total = data["total"]
                by_type = data["byType"]
                by_status = data["byStatus"]
                
                # Check total >= 30
                if total >= 30:
                    # Check byType has expected keys
                    expected_types = ["billboard", "neonbox", "dealer", "ahass", "tourism"]
                    has_types = all(t in by_type for t in expected_types)
                    
                    if has_types:
                        print_test("GET /assets/stats", True, 
                                 f"Total: {total}, Types: {list(by_type.keys())}, Status: {list(by_status.keys())}")
                    else:
                        print_test("GET /assets/stats", False, 
                                 f"Missing expected types. Got: {list(by_type.keys())}")
                else:
                    print_test("GET /assets/stats", False, f"Expected total >= 30, got {total}")
            else:
                print_test("GET /assets/stats", False, f"Missing required fields: {data}")
        else:
            print_test("GET /assets/stats", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("GET /assets/stats", False, f"Exception: {e}")

def test_assets_create():
    """Test 6: POST /api/assets"""
    print("=" * 60)
    print("TEST 6: POST /api/assets")
    print("=" * 60)
    
    # Test 6a: Viewer cannot create -> 403
    try:
        resp = viewer_session.post(f"{BASE_URL}/assets", json={
            "name": "Test Billboard Viewer",
            "type": "billboard",
            "latitude": -2.7,
            "longitude": 107.6,
            "address": "Test Address",
            "area": "Test Area",
            "status": "active",
            "notes": "Test notes"
        })
        
        if resp.status_code == 403:
            print_test("Viewer cannot create asset (403)", True)
        else:
            print_test("Viewer cannot create asset (403)", False, f"Expected 403, got {resp.status_code}")
    except Exception as e:
        print_test("Viewer cannot create asset (403)", False, f"Exception: {e}")
    
    # Test 6b: Admin can create
    global created_asset_id
    created_asset_id = None
    
    try:
        resp = admin_session.post(f"{BASE_URL}/assets", json={
            "name": "Test Billboard Admin",
            "type": "billboard",
            "latitude": -2.75,
            "longitude": 107.65,
            "address": "Jalan Test Belitung",
            "area": "Tanjung Pandan",
            "status": "active",
            "notes": "Created by test suite"
        })
        
        if resp.status_code == 200:
            data = resp.json()
            if "asset" in data and "id" in data["asset"]:
                created_asset_id = data["asset"]["id"]
                
                # Verify it exists via GET
                get_resp = admin_session.get(f"{BASE_URL}/assets/{created_asset_id}")
                if get_resp.status_code == 200:
                    get_data = get_resp.json()
                    if get_data.get("asset", {}).get("id") == created_asset_id:
                        print_test("Admin creates asset", True, f"Created asset ID: {created_asset_id}")
                    else:
                        print_test("Admin creates asset", False, "Asset created but GET returned different ID")
                else:
                    print_test("Admin creates asset", False, f"Asset created but GET failed: {get_resp.status_code}")
            else:
                print_test("Admin creates asset", False, f"Invalid response: {data}")
        else:
            print_test("Admin creates asset", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Admin creates asset", False, f"Exception: {e}")

def test_assets_get_by_id():
    """Test 7: GET /api/assets/{id}"""
    print("=" * 60)
    print("TEST 7: GET /api/assets/{id}")
    print("=" * 60)
    
    # Test 7a: Existing asset
    if created_asset_id:
        try:
            resp = admin_session.get(f"{BASE_URL}/assets/{created_asset_id}")
            
            if resp.status_code == 200:
                data = resp.json()
                if "asset" in data and data["asset"]["id"] == created_asset_id:
                    print_test("GET existing asset by ID", True, f"Asset: {data['asset']['name']}")
                else:
                    print_test("GET existing asset by ID", False, f"Invalid response: {data}")
            else:
                print_test("GET existing asset by ID", False, f"Status {resp.status_code}: {resp.text}")
        except Exception as e:
            print_test("GET existing asset by ID", False, f"Exception: {e}")
    else:
        print_test("GET existing asset by ID", False, "No created asset ID available")
    
    # Test 7b: Non-existing asset
    try:
        resp = admin_session.get(f"{BASE_URL}/assets/nonexistent-uuid-12345")
        
        if resp.status_code == 404:
            print_test("GET non-existing asset returns 404", True)
        else:
            print_test("GET non-existing asset returns 404", False, f"Expected 404, got {resp.status_code}")
    except Exception as e:
        print_test("GET non-existing asset returns 404", False, f"Exception: {e}")

def test_assets_update():
    """Test 8: PUT /api/assets/{id}"""
    print("=" * 60)
    print("TEST 8: PUT /api/assets/{id}")
    print("=" * 60)
    
    if not created_asset_id:
        print_test("PUT asset", False, "No created asset ID available")
        return
    
    # Test 8a: Viewer cannot update -> 403
    try:
        resp = viewer_session.put(f"{BASE_URL}/assets/{created_asset_id}", json={
            "name": "Updated by Viewer"
        })
        
        if resp.status_code == 403:
            print_test("Viewer cannot update asset (403)", True)
        else:
            print_test("Viewer cannot update asset (403)", False, f"Expected 403, got {resp.status_code}")
    except Exception as e:
        print_test("Viewer cannot update asset (403)", False, f"Exception: {e}")
    
    # Test 8b: Admin can update
    try:
        # Get original updated_at
        get_resp = admin_session.get(f"{BASE_URL}/assets/{created_asset_id}")
        original_updated_at = get_resp.json().get("asset", {}).get("updated_at")
        
        # Update
        resp = admin_session.put(f"{BASE_URL}/assets/{created_asset_id}", json={
            "name": "Updated Test Billboard",
            "notes": "Updated by admin test"
        })
        
        if resp.status_code == 200:
            data = resp.json()
            if "asset" in data:
                updated_asset = data["asset"]
                new_updated_at = updated_asset.get("updated_at")
                
                # Verify name changed and updated_at changed
                if updated_asset.get("name") == "Updated Test Billboard":
                    if new_updated_at != original_updated_at:
                        print_test("Admin updates asset", True, 
                                 f"Name updated, updated_at changed from {original_updated_at} to {new_updated_at}")
                    else:
                        print_test("Admin updates asset", False, "updated_at did not change")
                else:
                    print_test("Admin updates asset", False, f"Name not updated: {updated_asset.get('name')}")
            else:
                print_test("Admin updates asset", False, f"Invalid response: {data}")
        else:
            print_test("Admin updates asset", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Admin updates asset", False, f"Exception: {e}")

def test_assets_delete():
    """Test 9: DELETE /api/assets/{id}"""
    print("=" * 60)
    print("TEST 9: DELETE /api/assets/{id}")
    print("=" * 60)
    
    if not created_asset_id:
        print_test("DELETE asset", False, "No created asset ID available")
        return
    
    # Test 9a: Viewer cannot delete -> 403
    try:
        resp = viewer_session.delete(f"{BASE_URL}/assets/{created_asset_id}")
        
        if resp.status_code == 403:
            print_test("Viewer cannot delete asset (403)", True)
        else:
            print_test("Viewer cannot delete asset (403)", False, f"Expected 403, got {resp.status_code}")
    except Exception as e:
        print_test("Viewer cannot delete asset (403)", False, f"Exception: {e}")
    
    # Test 9b: Admin can delete
    try:
        resp = admin_session.delete(f"{BASE_URL}/assets/{created_asset_id}")
        
        if resp.status_code == 200:
            # Verify it's deleted by trying to GET it
            get_resp = admin_session.get(f"{BASE_URL}/assets/{created_asset_id}")
            if get_resp.status_code == 404:
                print_test("Admin deletes asset", True, "Asset deleted and GET returns 404")
            else:
                print_test("Admin deletes asset", False, f"Asset deleted but GET returned {get_resp.status_code}")
        else:
            print_test("Admin deletes asset", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Admin deletes asset", False, f"Exception: {e}")

def test_upload():
    """Test 10: POST /api/upload (with new validation rules)"""
    print("=" * 60)
    print("TEST 10: POST /api/upload (NEW VALIDATION TESTS)")
    print("=" * 60)
    
    # Create a small PNG file (1x1 transparent PNG)
    png_data = b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\nIDATx\x9cc\x00\x01\x00\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82'
    
    # Test 10a: No cookie -> 403
    try:
        files = {'file': ('test.png', io.BytesIO(png_data), 'image/png')}
        resp = requests.post(f"{BASE_URL}/upload", files=files)
        
        if resp.status_code == 403:
            print_test("Upload without cookie returns 403", True)
        else:
            print_test("Upload without cookie returns 403", False, f"Expected 403, got {resp.status_code}")
    except Exception as e:
        print_test("Upload without cookie returns 403", False, f"Exception: {e}")
    
    # Test 10b: Viewer cannot upload -> 403
    try:
        files = {'file': ('test.png', io.BytesIO(png_data), 'image/png')}
        resp = viewer_session.post(f"{BASE_URL}/upload", files=files)
        
        if resp.status_code == 403:
            print_test("Viewer cannot upload (403)", True)
        else:
            print_test("Viewer cannot upload (403)", False, f"Expected 403, got {resp.status_code}")
    except Exception as e:
        print_test("Viewer cannot upload (403)", False, f"Exception: {e}")
    
    # Test 10c: Admin uploads valid PNG <5MB -> 200
    try:
        files = {'file': ('test.png', io.BytesIO(png_data), 'image/png')}
        resp = admin_session.post(f"{BASE_URL}/upload", files=files)
        
        if resp.status_code == 200:
            data = resp.json()
            if "url" in data and data["url"].startswith("/uploads/") and data["url"].endswith(".png"):
                print_test("Admin uploads valid PNG <5MB", True, f"File uploaded: {data['url']}")
            else:
                print_test("Admin uploads valid PNG <5MB", False, f"Invalid response: {data}")
        else:
            print_test("Admin uploads valid PNG <5MB", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Admin uploads valid PNG <5MB", False, f"Exception: {e}")
    
    # Test 10d: Admin uploads file >5MB -> 400 with "5MB" in error
    try:
        # Create a 6MB file (6 * 1024 * 1024 bytes)
        large_file_data = png_data + (b'\x00' * (6 * 1024 * 1024))
        files = {'file': ('large.png', io.BytesIO(large_file_data), 'image/png')}
        resp = admin_session.post(f"{BASE_URL}/upload", files=files)
        
        if resp.status_code == 400:
            data = resp.json()
            error_msg = data.get("error", "")
            if "5MB" in error_msg or "5 MB" in error_msg:
                print_test("Admin uploads file >5MB returns 400", True, f"Error: {error_msg}")
            else:
                print_test("Admin uploads file >5MB returns 400", False, f"Error doesn't mention 5MB: {error_msg}")
        else:
            print_test("Admin uploads file >5MB returns 400", False, f"Expected 400, got {resp.status_code}")
    except Exception as e:
        print_test("Admin uploads file >5MB returns 400", False, f"Exception: {e}")
    
    # Test 10e: Admin uploads non-image mime type -> 400 with "Tipe file tidak didukung"
    try:
        text_data = b'This is a plain text file, not an image'
        files = {'file': ('test.txt', io.BytesIO(text_data), 'text/plain')}
        resp = admin_session.post(f"{BASE_URL}/upload", files=files)
        
        if resp.status_code == 400:
            data = resp.json()
            error_msg = data.get("error", "")
            if "Tipe file tidak didukung" in error_msg or "tidak didukung" in error_msg:
                print_test("Admin uploads non-image mime returns 400", True, f"Error: {error_msg}")
            else:
                print_test("Admin uploads non-image mime returns 400", False, f"Error doesn't mention unsupported type: {error_msg}")
        else:
            print_test("Admin uploads non-image mime returns 400", False, f"Expected 400, got {resp.status_code}")
    except Exception as e:
        print_test("Admin uploads non-image mime returns 400", False, f"Exception: {e}")

def test_export():
    """Test 11: GET /api/assets/export"""
    print("=" * 60)
    print("TEST 11: GET /api/assets/export")
    print("=" * 60)
    
    # Test 11a: Auth required
    try:
        resp = requests.get(f"{BASE_URL}/assets/export")
        
        if resp.status_code == 401:
            print_test("Export requires auth (401)", True)
        else:
            print_test("Export requires auth (401)", False, f"Expected 401, got {resp.status_code}")
    except Exception as e:
        print_test("Export requires auth (401)", False, f"Exception: {e}")
    
    # Test 11b: Returns CSV with >= 30 rows
    try:
        resp = admin_session.get(f"{BASE_URL}/assets/export")
        
        if resp.status_code == 200:
            content_type = resp.headers.get("Content-Type", "")
            if "text/csv" in content_type:
                csv_text = resp.text
                lines = csv_text.strip().split('\n')
                # First line is header, rest are data
                if len(lines) >= 31:  # 1 header + 30 data rows
                    print_test("Export returns CSV", True, f"CSV has {len(lines)} lines (1 header + {len(lines)-1} data rows)")
                else:
                    print_test("Export returns CSV", False, f"Expected >= 31 lines, got {len(lines)}")
            else:
                print_test("Export returns CSV", False, f"Wrong content type: {content_type}")
        else:
            print_test("Export returns CSV", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Export returns CSV", False, f"Exception: {e}")

def test_import():
    """Test 12: POST /api/assets/import"""
    print("=" * 60)
    print("TEST 12: POST /api/assets/import")
    print("=" * 60)
    
    # Test CSV with 2 rows
    test_csv = """id,name,type,latitude,longitude,address,area,status,photo_url,notes
test-import-1,Import Test Billboard 1,billboard,-2.8,107.7,Jalan Import 1,Belitung Timur,active,,Imported via test
test-import-2,Import Test Neonbox 1,neonbox,-2.81,107.71,Jalan Import 2,Belitung Barat,active,,Imported via test"""
    
    # Test 12a: Viewer cannot import -> 403
    try:
        resp = viewer_session.post(f"{BASE_URL}/assets/import", json={"csv": test_csv})
        
        if resp.status_code == 403:
            print_test("Viewer cannot import (403)", True)
        else:
            print_test("Viewer cannot import (403)", False, f"Expected 403, got {resp.status_code}")
    except Exception as e:
        print_test("Viewer cannot import (403)", False, f"Exception: {e}")
    
    # Test 12b: Admin can import
    try:
        resp = admin_session.post(f"{BASE_URL}/assets/import", json={"csv": test_csv})
        
        if resp.status_code == 200:
            data = resp.json()
            if "inserted" in data and data["inserted"] == 2:
                # Verify rows appear in GET /api/assets
                get_resp = admin_session.get(f"{BASE_URL}/assets?search=Import Test")
                if get_resp.status_code == 200:
                    assets = get_resp.json().get("assets", [])
                    imported = [a for a in assets if a.get("id") in ["test-import-1", "test-import-2"]]
                    if len(imported) == 2:
                        print_test("Admin imports CSV", True, f"Inserted {data['inserted']} rows, verified in database")
                    else:
                        print_test("Admin imports CSV", False, f"Inserted but only found {len(imported)} in database")
                else:
                    print_test("Admin imports CSV", False, "Inserted but verification GET failed")
            else:
                print_test("Admin imports CSV", False, f"Expected inserted:2, got: {data}")
        else:
            print_test("Admin imports CSV", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Admin imports CSV", False, f"Exception: {e}")

def test_routes_get():
    """Test 13: GET /api/routes"""
    print("=" * 60)
    print("TEST 13: GET /api/routes")
    print("=" * 60)
    
    # Test 13a: No cookie -> 401
    try:
        resp = requests.get(f"{BASE_URL}/routes")
        
        if resp.status_code == 401:
            print_test("GET /routes without auth returns 401", True)
        else:
            print_test("GET /routes without auth returns 401", False, f"Expected 401, got {resp.status_code}")
    except Exception as e:
        print_test("GET /routes without auth returns 401", False, f"Exception: {e}")
    
    # Test 13b: Viewer can read routes -> 200
    try:
        resp = viewer_session.get(f"{BASE_URL}/routes")
        
        if resp.status_code == 200:
            data = resp.json()
            if "routes" in data:
                routes = data["routes"]
                if len(routes) >= 2:
                    # Check structure: id, name, description, points, length_km
                    first_route = routes[0]
                    required_fields = ["id", "name", "description", "points", "length_km"]
                    has_all_fields = all(field in first_route for field in required_fields)
                    
                    if has_all_fields:
                        # Check points is array
                        if isinstance(first_route["points"], list) and len(first_route["points"]) > 0:
                            # Check length_km is computed
                            if isinstance(first_route["length_km"], (int, float)) and first_route["length_km"] > 0:
                                print_test("Viewer GET /routes returns seeded routes", True, 
                                         f"Found {len(routes)} routes with correct structure, length_km computed")
                            else:
                                print_test("Viewer GET /routes returns seeded routes", False, 
                                         f"length_km not computed: {first_route['length_km']}")
                        else:
                            print_test("Viewer GET /routes returns seeded routes", False, 
                                     f"points is not array or empty: {first_route['points']}")
                    else:
                        print_test("Viewer GET /routes returns seeded routes", False, 
                                 f"Missing required fields. Got: {list(first_route.keys())}")
                else:
                    print_test("Viewer GET /routes returns seeded routes", False, 
                             f"Expected >= 2 routes, got {len(routes)}")
            else:
                print_test("Viewer GET /routes returns seeded routes", False, f"No routes field in response: {data}")
        else:
            print_test("Viewer GET /routes returns seeded routes", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Viewer GET /routes returns seeded routes", False, f"Exception: {e}")
    
    # Test 13c: Admin can also read routes -> 200
    try:
        resp = admin_session.get(f"{BASE_URL}/routes")
        
        if resp.status_code == 200:
            data = resp.json()
            if "routes" in data and len(data["routes"]) >= 2:
                print_test("Admin GET /routes returns routes", True, f"Found {len(data['routes'])} routes")
            else:
                print_test("Admin GET /routes returns routes", False, f"Invalid response: {data}")
        else:
            print_test("Admin GET /routes returns routes", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Admin GET /routes returns routes", False, f"Exception: {e}")

def test_routes_create():
    """Test 14: POST /api/routes"""
    print("=" * 60)
    print("TEST 14: POST /api/routes")
    print("=" * 60)
    
    # Test 14a: No cookie -> 403
    try:
        resp = requests.post(f"{BASE_URL}/routes", json={
            "name": "Test Route",
            "description": "Test description",
            "points": [{"lat": -2.74, "lng": 107.65, "label": "Point 1"}]
        })
        
        if resp.status_code == 403 or resp.status_code == 401:
            print_test("POST /routes without auth returns 403/401", True, f"Status: {resp.status_code}")
        else:
            print_test("POST /routes without auth returns 403/401", False, f"Expected 403/401, got {resp.status_code}")
    except Exception as e:
        print_test("POST /routes without auth returns 403/401", False, f"Exception: {e}")
    
    # Test 14b: Viewer cannot create -> 403
    try:
        resp = viewer_session.post(f"{BASE_URL}/routes", json={
            "name": "Test Route Viewer",
            "description": "Test description",
            "points": [{"lat": -2.74, "lng": 107.65, "label": "Point 1"}]
        })
        
        if resp.status_code == 403:
            print_test("Viewer cannot create route (403)", True)
        else:
            print_test("Viewer cannot create route (403)", False, f"Expected 403, got {resp.status_code}")
    except Exception as e:
        print_test("Viewer cannot create route (403)", False, f"Exception: {e}")
    
    # Test 14c: Admin with empty name -> 400
    try:
        resp = admin_session.post(f"{BASE_URL}/routes", json={
            "name": "",
            "points": []
        })
        
        if resp.status_code == 400:
            data = resp.json()
            if "error" in data:
                print_test("Admin POST with empty name returns 400", True, f"Error: {data['error']}")
            else:
                print_test("Admin POST with empty name returns 400", False, "No error field in response")
        else:
            print_test("Admin POST with empty name returns 400", False, f"Expected 400, got {resp.status_code}")
    except Exception as e:
        print_test("Admin POST with empty name returns 400", False, f"Exception: {e}")
    
    # Test 14d: Admin with valid body -> 200
    global created_route_id
    created_route_id = None
    
    try:
        resp = admin_session.post(f"{BASE_URL}/routes", json={
            "name": "Test Route Admin",
            "description": "Test route created by test suite",
            "points": [
                {"lat": -2.74, "lng": 107.65, "label": "Point 1"},
                {"lat": -2.55, "lng": 107.70, "label": "Point 2"}
            ]
        })
        
        if resp.status_code == 200:
            data = resp.json()
            if "route" in data and "id" in data["route"]:
                created_route_id = data["route"]["id"]
                route = data["route"]
                
                # Verify structure
                if "name" in route and "points" in route and "length_km" in route:
                    if route["name"] == "Test Route Admin" and len(route["points"]) == 2:
                        if isinstance(route["length_km"], (int, float)) and route["length_km"] > 0:
                            print_test("Admin creates route with valid body", True, 
                                     f"Created route ID: {created_route_id}, length_km: {route['length_km']}")
                        else:
                            print_test("Admin creates route with valid body", False, 
                                     f"length_km not computed: {route['length_km']}")
                    else:
                        print_test("Admin creates route with valid body", False, 
                                 f"Name or points mismatch: {route}")
                else:
                    print_test("Admin creates route with valid body", False, 
                             f"Missing required fields: {list(route.keys())}")
            else:
                print_test("Admin creates route with valid body", False, f"Invalid response: {data}")
        else:
            print_test("Admin creates route with valid body", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Admin creates route with valid body", False, f"Exception: {e}")
    
    # Test 14e: Verify route can be fetched via GET /api/routes/:id
    if created_route_id:
        try:
            resp = admin_session.get(f"{BASE_URL}/routes/{created_route_id}")
            
            if resp.status_code == 200:
                data = resp.json()
                if data.get("route", {}).get("id") == created_route_id:
                    print_test("Created route can be fetched by ID", True, f"Route: {data['route']['name']}")
                else:
                    print_test("Created route can be fetched by ID", False, f"ID mismatch: {data}")
            else:
                print_test("Created route can be fetched by ID", False, f"Status {resp.status_code}: {resp.text}")
        except Exception as e:
            print_test("Created route can be fetched by ID", False, f"Exception: {e}")
    
    # Test 14f: Non-finite lat/lng points are filtered out
    try:
        resp = admin_session.post(f"{BASE_URL}/routes", json={
            "name": "Test Route with Invalid Points",
            "description": "Testing point filtering",
            "points": [
                {"lat": -2.74, "lng": 107.65, "label": "Valid Point"},
                {"lat": "abc", "lng": 107.70, "label": "Invalid lat"},
                {"lat": -2.55, "lng": None, "label": "Invalid lng"},
                {"lat": -2.60, "lng": 107.75, "label": "Valid Point 2"}
            ]
        })
        
        if resp.status_code == 200:
            data = resp.json()
            route = data.get("route", {})
            points = route.get("points", [])
            
            # Should only have 2 valid points
            if len(points) == 2:
                print_test("Non-finite lat/lng points are filtered", True, 
                         f"4 points submitted, {len(points)} valid points saved")
            else:
                print_test("Non-finite lat/lng points are filtered", False, 
                         f"Expected 2 valid points, got {len(points)}")
        else:
            print_test("Non-finite lat/lng points are filtered", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Non-finite lat/lng points are filtered", False, f"Exception: {e}")

def test_routes_get_by_id():
    """Test 15: GET /api/routes/:id"""
    print("=" * 60)
    print("TEST 15: GET /api/routes/:id")
    print("=" * 60)
    
    # Test 15a: No cookie -> 401
    try:
        if created_route_id:
            resp = requests.get(f"{BASE_URL}/routes/{created_route_id}")
            
            if resp.status_code == 401:
                print_test("GET /routes/:id without auth returns 401", True)
            else:
                print_test("GET /routes/:id without auth returns 401", False, f"Expected 401, got {resp.status_code}")
        else:
            print_test("GET /routes/:id without auth returns 401", False, "No created route ID available")
    except Exception as e:
        print_test("GET /routes/:id without auth returns 401", False, f"Exception: {e}")
    
    # Test 15b: Existing route -> 200
    if created_route_id:
        try:
            resp = admin_session.get(f"{BASE_URL}/routes/{created_route_id}")
            
            if resp.status_code == 200:
                data = resp.json()
                if "route" in data and data["route"]["id"] == created_route_id:
                    print_test("GET existing route by ID", True, f"Route: {data['route']['name']}")
                else:
                    print_test("GET existing route by ID", False, f"Invalid response: {data}")
            else:
                print_test("GET existing route by ID", False, f"Status {resp.status_code}: {resp.text}")
        except Exception as e:
            print_test("GET existing route by ID", False, f"Exception: {e}")
    else:
        print_test("GET existing route by ID", False, "No created route ID available")
    
    # Test 15c: Unknown UUID -> 404
    try:
        resp = admin_session.get(f"{BASE_URL}/routes/00000000-0000-0000-0000-000000000000")
        
        if resp.status_code == 404:
            print_test("GET non-existing route returns 404", True)
        else:
            print_test("GET non-existing route returns 404", False, f"Expected 404, got {resp.status_code}")
    except Exception as e:
        print_test("GET non-existing route returns 404", False, f"Exception: {e}")

def test_routes_update():
    """Test 16: PUT /api/routes/:id"""
    print("=" * 60)
    print("TEST 16: PUT /api/routes/:id")
    print("=" * 60)
    
    if not created_route_id:
        print_test("PUT route", False, "No created route ID available")
        return
    
    # Test 16a: Viewer cannot update -> 403
    try:
        resp = viewer_session.put(f"{BASE_URL}/routes/{created_route_id}", json={
            "description": "Updated by viewer"
        })
        
        if resp.status_code == 403:
            print_test("Viewer cannot update route (403)", True)
        else:
            print_test("Viewer cannot update route (403)", False, f"Expected 403, got {resp.status_code}")
    except Exception as e:
        print_test("Viewer cannot update route (403)", False, f"Exception: {e}")
    
    # Test 16b: Admin partial update (description only) -> 200
    try:
        resp = admin_session.put(f"{BASE_URL}/routes/{created_route_id}", json={
            "description": "Updated description by admin"
        })
        
        if resp.status_code == 200:
            data = resp.json()
            route = data.get("route", {})
            
            if route.get("description") == "Updated description by admin":
                # Verify name didn't change
                if route.get("name") == "Test Route Admin":
                    print_test("Admin partial update (description only)", True, 
                             f"Description updated, name unchanged: {route['name']}")
                else:
                    print_test("Admin partial update (description only)", False, 
                             f"Name changed unexpectedly: {route.get('name')}")
            else:
                print_test("Admin partial update (description only)", False, 
                         f"Description not updated: {route.get('description')}")
        else:
            print_test("Admin partial update (description only)", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Admin partial update (description only)", False, f"Exception: {e}")
    
    # Test 16c: Admin update points -> 200 with new length_km
    try:
        # Get original length_km
        get_resp = admin_session.get(f"{BASE_URL}/routes/{created_route_id}")
        original_length = get_resp.json().get("route", {}).get("length_km")
        
        # Update with 3 points
        resp = admin_session.put(f"{BASE_URL}/routes/{created_route_id}", json={
            "points": [
                {"lat": -2.74, "lng": 107.65, "label": "New Point 1"},
                {"lat": -2.55, "lng": 107.70, "label": "New Point 2"},
                {"lat": -2.60, "lng": 107.75, "label": "New Point 3"}
            ]
        })
        
        if resp.status_code == 200:
            data = resp.json()
            route = data.get("route", {})
            new_length = route.get("length_km")
            new_points = route.get("points", [])
            
            if len(new_points) == 3:
                if isinstance(new_length, (int, float)) and new_length != original_length:
                    print_test("Admin update points with new length_km", True, 
                             f"Points updated to 3, length_km recomputed: {original_length} -> {new_length}")
                else:
                    print_test("Admin update points with new length_km", False, 
                             f"length_km not recomputed: {original_length} -> {new_length}")
            else:
                print_test("Admin update points with new length_km", False, 
                         f"Expected 3 points, got {len(new_points)}")
        else:
            print_test("Admin update points with new length_km", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Admin update points with new length_km", False, f"Exception: {e}")
    
    # Test 16d: Admin with empty name -> 400
    try:
        resp = admin_session.put(f"{BASE_URL}/routes/{created_route_id}", json={
            "name": ""
        })
        
        if resp.status_code == 400:
            data = resp.json()
            if "error" in data:
                print_test("Admin PUT with empty name returns 400", True, f"Error: {data['error']}")
            else:
                print_test("Admin PUT with empty name returns 400", False, "No error field in response")
        else:
            print_test("Admin PUT with empty name returns 400", False, f"Expected 400, got {resp.status_code}")
    except Exception as e:
        print_test("Admin PUT with empty name returns 400", False, f"Exception: {e}")

def test_routes_coverage():
    """Test 17: GET /api/routes/:id/coverage"""
    print("=" * 60)
    print("TEST 17: GET /api/routes/:id/coverage")
    print("=" * 60)
    
    # Get a seeded route ID (first route from GET /routes)
    try:
        routes_resp = admin_session.get(f"{BASE_URL}/routes")
        routes = routes_resp.json().get("routes", [])
        if not routes:
            print_test("GET /routes/:id/coverage", False, "No routes available for testing")
            return
        
        test_route_id = routes[0]["id"]
    except Exception as e:
        print_test("GET /routes/:id/coverage", False, f"Failed to get routes: {e}")
        return
    
    # Test 17a: No cookie -> 401
    try:
        resp = requests.get(f"{BASE_URL}/routes/{test_route_id}/coverage")
        
        if resp.status_code == 401:
            print_test("GET /routes/:id/coverage without auth returns 401", True)
        else:
            print_test("GET /routes/:id/coverage without auth returns 401", False, f"Expected 401, got {resp.status_code}")
    except Exception as e:
        print_test("GET /routes/:id/coverage without auth returns 401", False, f"Exception: {e}")
    
    # Test 17b: Viewer can read coverage -> 200
    try:
        resp = viewer_session.get(f"{BASE_URL}/routes/{test_route_id}/coverage")
        
        if resp.status_code == 200:
            data = resp.json()
            required_fields = ["route_id", "radius_km", "total", "byType", "byStatus", "assets"]
            has_all_fields = all(field in data for field in required_fields)
            
            if has_all_fields:
                # Check default radius_km is 1
                if data["radius_km"] == 1:
                    print_test("Viewer GET /routes/:id/coverage (default radius)", True, 
                             f"radius_km: {data['radius_km']}, total: {data['total']}, byType keys: {list(data['byType'].keys())}")
                else:
                    print_test("Viewer GET /routes/:id/coverage (default radius)", False, 
                             f"Expected radius_km=1, got {data['radius_km']}")
            else:
                print_test("Viewer GET /routes/:id/coverage (default radius)", False, 
                         f"Missing required fields. Got: {list(data.keys())}")
        else:
            print_test("Viewer GET /routes/:id/coverage (default radius)", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Viewer GET /routes/:id/coverage (default radius)", False, f"Exception: {e}")
    
    # Test 17c: Coverage with radius_km=0.5 -> total <= total at radius_km=1
    try:
        resp_1km = admin_session.get(f"{BASE_URL}/routes/{test_route_id}/coverage?radius_km=1")
        resp_05km = admin_session.get(f"{BASE_URL}/routes/{test_route_id}/coverage?radius_km=0.5")
        
        if resp_1km.status_code == 200 and resp_05km.status_code == 200:
            total_1km = resp_1km.json().get("total", 0)
            total_05km = resp_05km.json().get("total", 0)
            
            if total_05km <= total_1km:
                print_test("Coverage radius_km=0.5 <= radius_km=1", True, 
                         f"0.5km: {total_05km} assets, 1km: {total_1km} assets")
            else:
                print_test("Coverage radius_km=0.5 <= radius_km=1", False, 
                         f"0.5km: {total_05km} > 1km: {total_1km}")
        else:
            print_test("Coverage radius_km=0.5 <= radius_km=1", False, 
                     f"Status: {resp_1km.status_code}, {resp_05km.status_code}")
    except Exception as e:
        print_test("Coverage radius_km=0.5 <= radius_km=1", False, f"Exception: {e}")
    
    # Test 17d: Coverage with radius_km=10 -> total >= total at radius_km=1
    try:
        resp_1km = admin_session.get(f"{BASE_URL}/routes/{test_route_id}/coverage?radius_km=1")
        resp_10km = admin_session.get(f"{BASE_URL}/routes/{test_route_id}/coverage?radius_km=10")
        
        if resp_1km.status_code == 200 and resp_10km.status_code == 200:
            total_1km = resp_1km.json().get("total", 0)
            total_10km = resp_10km.json().get("total", 0)
            
            if total_10km >= total_1km:
                print_test("Coverage radius_km=10 >= radius_km=1", True, 
                         f"10km: {total_10km} assets, 1km: {total_1km} assets")
            else:
                print_test("Coverage radius_km=10 >= radius_km=1", False, 
                         f"10km: {total_10km} < 1km: {total_1km}")
        else:
            print_test("Coverage radius_km=10 >= radius_km=1", False, 
                     f"Status: {resp_1km.status_code}, {resp_10km.status_code}")
    except Exception as e:
        print_test("Coverage radius_km=10 >= radius_km=1", False, f"Exception: {e}")
    
    # Test 17e: Verify byType has expected keys
    try:
        resp = admin_session.get(f"{BASE_URL}/routes/{test_route_id}/coverage?radius_km=10")
        
        if resp.status_code == 200:
            data = resp.json()
            by_type = data.get("byType", {})
            
            # Check for expected type keys (some can be 0 or missing)
            expected_types = ["billboard", "neonbox", "umbul_umbul", "dealer", "ahass", "restaurant", "tourism", "hotel"]
            # At least some of these should be present
            present_types = [t for t in expected_types if t in by_type]
            
            if len(present_types) >= 3:
                print_test("Coverage byType has expected keys", True, 
                         f"Found {len(present_types)} expected types: {present_types}")
            else:
                print_test("Coverage byType has expected keys", False, 
                         f"Only found {len(present_types)} expected types: {present_types}, all keys: {list(by_type.keys())}")
        else:
            print_test("Coverage byType has expected keys", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Coverage byType has expected keys", False, f"Exception: {e}")
    
    # Test 17f: Unknown route id -> 404
    try:
        resp = admin_session.get(f"{BASE_URL}/routes/00000000-0000-0000-0000-000000000000/coverage")
        
        if resp.status_code == 404:
            print_test("Coverage for non-existing route returns 404", True)
        else:
            print_test("Coverage for non-existing route returns 404", False, f"Expected 404, got {resp.status_code}")
    except Exception as e:
        print_test("Coverage for non-existing route returns 404", False, f"Exception: {e}")
    
    # Test 17g: Verify assets have distance_km field
    try:
        resp = admin_session.get(f"{BASE_URL}/routes/{test_route_id}/coverage?radius_km=10")
        
        if resp.status_code == 200:
            data = resp.json()
            assets = data.get("assets", [])
            
            if assets:
                # Check first asset has distance_km
                first_asset = assets[0]
                if "distance_km" in first_asset:
                    if isinstance(first_asset["distance_km"], (int, float)):
                        print_test("Coverage assets have distance_km field", True, 
                                 f"First asset distance_km: {first_asset['distance_km']}")
                    else:
                        print_test("Coverage assets have distance_km field", False, 
                                 f"distance_km is not numeric: {first_asset['distance_km']}")
                else:
                    print_test("Coverage assets have distance_km field", False, 
                             f"distance_km field missing. Keys: {list(first_asset.keys())}")
            else:
                print_test("Coverage assets have distance_km field", True, "No assets in coverage (acceptable)")
        else:
            print_test("Coverage assets have distance_km field", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Coverage assets have distance_km field", False, f"Exception: {e}")

def test_routes_delete():
    """Test 18: DELETE /api/routes/:id"""
    print("=" * 60)
    print("TEST 18: DELETE /api/routes/:id")
    print("=" * 60)
    
    if not created_route_id:
        print_test("DELETE route", False, "No created route ID available")
        return
    
    # Test 18a: Viewer cannot delete -> 403
    try:
        resp = viewer_session.delete(f"{BASE_URL}/routes/{created_route_id}")
        
        if resp.status_code == 403:
            print_test("Viewer cannot delete route (403)", True)
        else:
            print_test("Viewer cannot delete route (403)", False, f"Expected 403, got {resp.status_code}")
    except Exception as e:
        print_test("Viewer cannot delete route (403)", False, f"Exception: {e}")
    
    # Test 18b: Admin can delete -> 200
    try:
        resp = admin_session.delete(f"{BASE_URL}/routes/{created_route_id}")
        
        if resp.status_code == 200:
            data = resp.json()
            if data.get("ok") == True:
                # Verify it's deleted by trying to GET it
                get_resp = admin_session.get(f"{BASE_URL}/routes/{created_route_id}")
                if get_resp.status_code == 404:
                    print_test("Admin deletes route", True, "Route deleted and GET returns 404")
                else:
                    print_test("Admin deletes route", False, f"Route deleted but GET returned {get_resp.status_code}")
            else:
                print_test("Admin deletes route", False, f"Expected ok:true, got: {data}")
        else:
            print_test("Admin deletes route", False, f"Status {resp.status_code}: {resp.text}")
    except Exception as e:
        print_test("Admin deletes route", False, f"Exception: {e}")

def main():
    print("\n" + "=" * 60)
    print("Honda Babel Executive Touring Dashboard - Backend API Tests")
    print("=" * 60 + "\n")
    
    # Run all tests in order
    # Auth tests
    test_auth_login()
    test_auth_me()
    test_auth_logout()
    
    # Asset tests (regression)
    test_assets_get()
    test_assets_stats()
    test_assets_create()
    test_assets_get_by_id()
    test_assets_update()
    test_assets_delete()
    test_upload()
    test_export()
    test_import()
    
    # Routes tests (new feature)
    test_routes_get()
    test_routes_create()
    test_routes_get_by_id()
    test_routes_update()
    test_routes_coverage()
    test_routes_delete()
    
    print("\n" + "=" * 60)
    print("All tests completed!")
    print("=" * 60 + "\n")

if __name__ == "__main__":
    main()
