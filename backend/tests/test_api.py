from datetime import date, timedelta


def register_and_auth(client, email: str, name: str = "Athlete", password: str = "strongpass123") -> dict:
    resp = client.post(
        "/api/auth/register",
        json={"email": email, "full_name": name, "password": password},
    )
    assert resp.status_code == 201, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_auth_and_settings(client):
    headers = register_and_auth(client, "alex@example.com", "Alex Runner")

    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "alex@example.com"
    assert me.json()["daily_step_goal"] == 10000

    upd = client.put(
        "/api/auth/settings",
        json={"daily_step_goal": 12000, "daily_protein_goal": 170.0, "theme": "instagram"},
        headers=headers,
    )
    assert upd.status_code == 200
    assert upd.json()["daily_step_goal"] == 12000
    assert upd.json()["daily_protein_goal"] == 170.0
    assert upd.json()["theme"] == "instagram"

    upd2 = client.put("/api/auth/settings", json={"theme": "ocean"}, headers=headers)
    assert upd2.status_code == 200
    assert upd2.json()["theme"] == "ocean"

    bad_login = client.post(
        "/api/auth/login",
        json={"email": "alex@example.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401
    assert "Incorrect password" in bad_login.json()["detail"]

    missing_login = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "strongpass123"},
    )
    assert missing_login.status_code == 404
    assert "create an account" in missing_login.json()["detail"].lower()

    # Forgot + reset password flow (local dev returns dev_reset_code)
    forgot = client.post("/api/auth/forgot-password", json={"email": "alex@example.com"})
    assert forgot.status_code == 200
    code = forgot.json()["dev_reset_code"]

    reset = client.post(
        "/api/auth/reset-password",
        json={"email": "alex@example.com", "reset_code": code, "new_password": "newpassword123"},
    )
    assert reset.status_code == 200
    assert "access_token" in reset.json()

    # Change password while authenticated
    chg = client.post(
        "/api/auth/change-password",
        json={"current_password": "newpassword123", "new_password": "finalpassword123"},
        headers={"Authorization": f"Bearer {reset.json()['access_token']}"},
    )
    assert chg.status_code == 200
    assert client.post(
        "/api/auth/login",
        json={"email": "alex@example.com", "password": "finalpassword123"},
    ).status_code == 200

    # Onboarding saves the 5 key inputs, auto-calculates calorie/protein targets, and seeds Day-1 weight
    onb = client.post(
        "/api/auth/onboarding",
        json={
            "current_weight_kg": 76.0,
            "height_cm": 176.0,
            "fitness_goal": "fat_loss",
            "target_weight_kg": 72.0,
            "training_mode": "home",
            "weekly_workout_goal": 5,
            "dietary_preference": "vegetarian",
        },
        headers=headers,
    )
    assert onb.status_code == 200
    body = onb.json()
    assert body["onboarding_completed"] is True
    assert body["height_cm"] == 176.0
    assert body["training_mode"] == "home"
    assert body["weekly_workout_goal"] == 5
    assert body["daily_protein_goal"] == 152.0
    meas = client.get("/api/measurements", headers=headers).json()
    assert len(meas["records"]) == 1
    assert meas["records"][0]["weight_kg"] == 76.0


def test_steps_crud_duplicate_prevention_and_isolation(client):
    h1 = register_and_auth(client, "u1@example.com", "User One")
    h2 = register_and_auth(client, "u2@example.com", "User Two")

    today = date.today()
    yesterday = today - timedelta(days=1)

    r1 = client.post(
        "/api/steps",
        json={"date": today.isoformat(), "steps": 9500, "notes": "Evening walk"},
        headers=h1,
    )
    assert r1.status_code == 201
    step_id = r1.json()["id"]

    # Duplicate date for same user rejected
    dup = client.post(
        "/api/steps",
        json={"date": today.isoformat(), "steps": 11000},
        headers=h1,
    )
    assert dup.status_code == 409

    # Same date allowed for different user
    r2 = client.post(
        "/api/steps",
        json={"date": today.isoformat(), "steps": 4200},
        headers=h2,
    )
    assert r2.status_code == 201

    # Add yesterday for u1
    r_prev = client.post(
        "/api/steps",
        json={"date": yesterday.isoformat(), "steps": 12300},
        headers=h1,
    )
    assert r_prev.status_code == 201

    # Update u1's today entry
    upd = client.put(
        f"/api/steps/{step_id}",
        json={"steps": 10500, "notes": "Updated walk"},
        headers=h1,
    )
    assert upd.status_code == 200
    assert upd.json()["steps"] == 10500

    # u2 cannot edit or delete u1's entry
    assert client.put(f"/api/steps/{step_id}", json={"steps": 1}, headers=h2).status_code == 404
    assert client.delete(f"/api/steps/{step_id}", headers=h2).status_code == 404

    # Add older date (~35 days ago) to verify multi-week & multi-month aggregation
    older = today - timedelta(days=35)
    r_old = client.post(
        "/api/steps",
        json={"date": older.isoformat(), "steps": 6000},
        headers=h1,
    )
    assert r_old.status_code == 201

    listing = client.get("/api/steps", headers=h1)
    assert listing.status_code == 200
    data = listing.json()
    assert len(data["records"]) == 3
    assert data["highest_day"]["steps"] == 12300
    assert data["today_steps"] == 10500
    assert sum(w["steps"] for w in data["weekly_series"]) == 28800
    assert sum(w["days_logged"] for w in data["weekly_series"]) == 3
    assert len(data["weekly_series"]) >= 2
    assert sum(m["steps"] for m in data["monthly_series"]) == 28800
    assert len(data["monthly_series"]) >= 5


def test_measurements_comparison_and_history(client):
    headers = register_and_auth(client, "meas@example.com")
    # Set height & gender so Navy body fat % auto-computes when neck & waist are logged
    client.put(
        "/api/auth/settings",
        json={"height_cm": 175.0, "gender": "male", "age": 28},
        headers=headers,
    )
    d1 = (date.today() - timedelta(days=15)).isoformat()
    d2 = date.today().isoformat()

    p1 = client.post(
        "/api/measurements",
        json={
            "measured_at": d1,
            "chest_cm": 100.0,
            "waist_cm": 84.0,
            "neck_cm": 38.0,
            "biceps_normal_cm": 34.0,
            "biceps_pumped_cm": 35.5,
            "thigh_cm": 56.0,
            "calf_cm": 37.0,
            "weight_kg": 76.0,
        },
        headers=headers,
    )
    assert p1.status_code == 201
    assert p1.json()["body_fat_pct"] is not None

    p2 = client.post(
        "/api/measurements",
        json={
            "measured_at": d2,
            "chest_cm": 102.0,
            "waist_cm": 82.0,
            "neck_cm": 38.0,
            "biceps_normal_cm": 34.5,
            "biceps_pumped_cm": 36.2,
            "thigh_cm": 57.0,
            "calf_cm": 37.5,
            "weight_kg": 75.2,
        },
        headers=headers,
    )
    assert p2.status_code == 201
    assert p2.json()["body_fat_pct"] < p1.json()["body_fat_pct"]

    res = client.get("/api/measurements", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert len(body["records"]) == 2
    chest_comp = next(c for c in body["comparison"] if c["field"] == "chest_cm")
    assert chest_comp["absolute_change"] == 2.0
    assert chest_comp["percent_change"] == 2.0
    waist_comp = next(c for c in body["comparison"] if c["field"] == "waist_cm")
    assert waist_comp["absolute_change"] == -2.0
    bf_comp = next(c for c in body["comparison"] if c["field"] == "body_fat_pct")
    assert bf_comp["absolute_change"] < 0


def test_diet_logs_meal_breakdown_and_foods(client):
    headers = register_and_auth(client, "diet@example.com")
    today = date.today().isoformat()

    l1 = client.post(
        "/api/diet",
        json={
            "date": today,
            "meal_type": "Breakfast",
            "food_name": "Oats & Whey",
            "quantity": 1,
            "unit": "serving",
            "calories": 320,
            "protein_g": 30,
            "carbs_g": 36,
            "fat_g": 5,
            "fiber_g": 5,
            "save_as_food_item": True,
        },
        headers=headers,
    )
    assert l1.status_code == 201

    l2 = client.post(
        "/api/diet",
        json={
            "date": today,
            "meal_type": "Lunch",
            "food_name": "Chicken Rice Bowl",
            "quantity": 350,
            "unit": "g",
            "calories": 550,
            "protein_g": 45,
            "carbs_g": 60,
            "fat_g": 12,
            "fiber_g": 4,
        },
        headers=headers,
    )
    assert l2.status_code == 201
    l2_id = l2.json()["id"]

    summary = client.get(f"/api/diet?target_date={today}", headers=headers)
    assert summary.status_code == 200
    data = summary.json()
    assert data["daily_totals"]["calories"] == 870.0
    assert data["daily_totals"]["protein_g"] == 75.0
    assert data["by_meal"]["Breakfast"]["totals"]["calories"] == 320.0
    assert data["by_meal"]["Lunch"]["totals"]["protein_g"] == 45.0

    foods = client.get("/api/diet/foods?q=Oats", headers=headers)
    assert foods.status_code == 200
    assert any(f["name"] == "Oats & Whey" for f in foods.json())

    # Auto-estimate from food library scales cleanly by quantity
    est = client.post(
        "/api/diet/estimate",
        json={"food_name": "Banana", "quantity": 2, "unit": "pieces"},
        headers=headers,
    )
    assert est.status_code == 200
    assert est.json()["source"] == "database"
    assert est.json()["calories"] == 210.0
    assert est.json()["protein_g"] == 2.6

    assert client.delete(f"/api/diet/{l2_id}", headers=headers).status_code == 204
    summary_after = client.get(f"/api/diet?target_date={today}", headers=headers).json()
    assert summary_after["daily_totals"]["calories"] == 320.0


def test_supplements_pack_tracking_and_isolation(client):
    h1 = register_and_auth(client, "supp1@example.com", "Supp User 1")
    h2 = register_and_auth(client, "supp2@example.com", "Supp User 2")

    start_d = (date.today() - timedelta(days=20)).isoformat()
    today_d = date.today().isoformat()

    p1 = client.post(
        "/api/supplements",
        json={
            "category": "Protein",
            "sub_type": "Soy",
            "name": "Soy Protein Isolate 1kg",
            "brand": "Nakpro",
            "pack_size": "1 kg",
            "started_at": start_d,
            "notes": "1 scoop post workout",
        },
        headers=h1,
    )
    assert p1.status_code == 201
    p1_id = p1.json()["id"]
    assert p1.json()["status"] == "active"
    assert p1.json()["days_used"] == 21

    # Add Creatine & Magnesium
    c1 = client.post(
        "/api/supplements",
        json={
            "category": "Medicine / Health",
            "sub_type": "Magnesium",
            "name": "Magnesium Glycinate",
            "pack_size": "60 tablets",
            "started_at": today_d,
        },
        headers=h1,
    )
    assert c1.status_code == 201

    # Mark protein packet finished
    fin = client.post(f"/api/supplements/{p1_id}/finish?finished_at={today_d}", headers=h1)
    assert fin.status_code == 200
    assert fin.json()["status"] == "finished"
    assert fin.json()["finished_at"] == today_d

    # User 2 cannot access or delete User 1's supplement record
    assert client.delete(f"/api/supplements/{p1_id}", headers=h2).status_code == 404

    listing = client.get("/api/supplements", headers=h1).json()
    assert len(listing["history"]) == 2
    assert len(listing["active"]) == 1
    assert listing["last_started_by_category"]["Protein"]["sub_type"] == "Soy"
    assert listing["last_started_by_category"]["Medicine / Health"]["sub_type"] == "Magnesium"


def test_workouts_exercise_search_sets_and_analytics(client):
    headers = register_and_auth(client, "gym@example.com")

    # Search seeded exercises by alias
    ex_resp = client.get("/api/exercises?q=Flat%20Bench%20Press", headers=headers)
    assert ex_resp.status_code == 200
    exercises = ex_resp.json()
    assert len(exercises) >= 1
    bench_id = exercises[0]["id"]

    # Create custom exercise & update it
    custom_resp = client.post(
        "/api/exercises",
        json={"name": "Cable Bayesian Curl", "aliases": "Bayesian Curl", "muscle_group": "Biceps"},
        headers=headers,
    )
    assert custom_resp.status_code == 201
    custom_id = custom_resp.json()["id"]

    upd_ex = client.put(
        f"/api/exercises/{custom_id}",
        json={"aliases": "Bayesian Cable Curl"},
        headers=headers,
    )
    assert upd_ex.status_code == 200
    assert upd_ex.json()["aliases"] == "Bayesian Cable Curl"

    # Unused custom exercise can be deleted; create a throwaway one to verify
    temp_ex = client.post(
        "/api/exercises",
        json={"name": "Temp Custom", "muscle_group": "Cardio"},
        headers=headers,
    ).json()
    assert client.delete(f"/api/exercises/{temp_ex['id']}", headers=headers).status_code == 204

    today = date.today().isoformat()
    w_resp = client.post(
        "/api/workouts",
        json={
            "date": today,
            "title": "Push & Arms",
            "exercises": [
                {
                    "exercise_id": bench_id,
                    "order_index": 0,
                    "sets": [
                        {"set_number": 1, "reps": 12, "weight_kg": 40},
                        {"set_number": 2, "reps": 10, "weight_kg": 50},
                        {"set_number": 3, "reps": 8, "weight_kg": 60},
                    ],
                },
                {
                    "exercise_id": custom_id,
                    "order_index": 1,
                    "sets": [
                        {"set_number": 1, "reps": 12, "weight_kg": 15},
                    ],
                },
            ],
        },
        headers=headers,
    )
    assert w_resp.status_code == 201, w_resp.text
    workout = w_resp.json()
    # Volume: (12*40 + 10*50 + 8*60) + (12*15) = (480 + 500 + 480) + 180 = 1640
    assert workout["total_volume"] == 1640.0
    assert workout["total_sets"] == 4

    # Exercise history
    hist = client.get(f"/api/exercises/{bench_id}/history", headers=headers)
    assert hist.status_code == 200
    assert hist.json()["personal_best_weight"] == 60.0
    assert hist.json()["personal_best_volume"] == 1460.0

    # Dashboard & Analytics endpoints (seed 6 prior days of steps/diet to verify >=6 chart points)
    for offset in range(6, 12):
        d_old = (date.today() - timedelta(days=offset)).isoformat()
        client.post("/api/steps", json={"date": d_old, "steps": 8000 + offset * 100}, headers=headers)
        client.post(
            "/api/diet",
            json={
                "date": d_old,
                "meal_type": "Lunch",
                "food_name": "Oats",
                "quantity": 100,
                "unit": "g",
                "calories": 380,
                "protein_g": 13,
                "carbs_g": 66,
                "fat_g": 7,
                "fiber_g": 10,
            },
            headers=headers,
        )

    dash = client.get("/api/analytics/dashboard?range=weekly", headers=headers)
    assert dash.status_code == 200
    dash_data = dash.json()
    assert dash_data["today_workout"]["total_volume"] == 1640.0
    assert len(dash_data["steps"]["series"]) >= 6
    assert len(dash_data["nutrition_series"]) >= 6

    overview = client.get(f"/api/analytics/overview?exercise_id={bench_id}", headers=headers)
    assert overview.status_code == 200
    ov = overview.json()
    assert ov["personal_best_weight"] == 60.0
    assert len(ov["exercise_progression"]) == 1
    assert len(ov["weekly_muscle_sets"]) == 1
    assert ov["weekly_muscle_sets"][0]["total_sets"] == 4
    assert ov["weekly_muscle_sets"][0]["by_muscle"]["Chest"] == 3
    assert ov["weekly_muscle_sets"][0]["by_muscle"]["Abs/Core"] == 0

    wk_sets = client.get("/api/workouts/weekly-sets", headers=headers)
    assert wk_sets.status_code == 200
    wk_data = wk_sets.json()
    assert wk_data["total_sets"] == 4
    chest_wk = next(m for m in wk_data["muscles"] if m["muscle_group"] == "Chest")
    assert chest_wk["sets"] == 3
    assert chest_wk["volume"] == 1460.0
    abs_wk = next(m for m in wk_data["muscles"] if m["muscle_group"] == "Abs/Core")
    assert abs_wk["sets"] == 0
