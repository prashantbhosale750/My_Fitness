from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Exercise, FoodItem

SEED_EXERCISES = [
    # Chest
    {"name": "Flat Barbell Bench Press", "aliases": "Bench Press, Flat Bench Press, Barbell Bench", "muscle_group": "Chest"},
    {"name": "Incline Dumbbell Press", "aliases": "Incline DB Press, Incline Chest Press", "muscle_group": "Chest"},
    {"name": "Incline Barbell Bench Press", "aliases": "Incline Bench, Incline Barbell Press", "muscle_group": "Chest"},
    {"name": "Flat Dumbbell Bench Press", "aliases": "DB Bench Press, Dumbbell Chest Press", "muscle_group": "Chest"},
    {"name": "Cable Chest Fly", "aliases": "Cable Flyes, Standing Cable Crossover, Pec Fly", "muscle_group": "Chest"},
    {"name": "Pec Deck Fly", "aliases": "Machine Chest Fly, Butterfly Machine", "muscle_group": "Chest"},
    {"name": "Chest Dips", "aliases": "Weighted Dips, Parallel Bar Dips", "muscle_group": "Chest"},
    {"name": "Push-Ups", "aliases": "Home, Pushups, Bodyweight Push Up", "muscle_group": "Chest"},
    {"name": "Incline Push-Ups", "aliases": "Home, Elevated Pushups, Wall or Bench Push Up", "muscle_group": "Chest"},
    {"name": "Decline Push-Ups", "aliases": "Home, Feet Elevated Pushups, Upper Chest", "muscle_group": "Chest"},
    {"name": "Diamond Push-Ups", "aliases": "Home, Close Grip Pushups, Chest & Triceps", "muscle_group": "Chest"},
    # Back
    {"name": "Lat Pulldown", "aliases": "Wide Grip Lat Pulldown, Cable Pulldown", "muscle_group": "Back"},
    {"name": "Seated Cable Row", "aliases": "Low Row, Cable Row, V-Bar Row", "muscle_group": "Back"},
    {"name": "Barbell Bent-Over Row", "aliases": "Barbell Row, Pendlay Row, Bent Over Row", "muscle_group": "Back"},
    {"name": "Single-Arm Dumbbell Row", "aliases": "One Arm DB Row, Dumbbell Row", "muscle_group": "Back"},
    {"name": "Pull-Ups", "aliases": "Home, Pullups, Chin-Ups, Bodyweight Pull Up", "muscle_group": "Back"},
    {"name": "Conventional Deadlift", "aliases": "Deadlift, Barbell Deadlift", "muscle_group": "Back"},
    {"name": "T-Bar Row", "aliases": "Chest Supported T-Bar Row, Landmine Row", "muscle_group": "Back"},
    {"name": "Face Pull", "aliases": "Rope Face Pull, Rear Delt Cable Pull", "muscle_group": "Back"},
    {"name": "Superman Hold", "aliases": "Home, Floor Back Extension, Bodyweight Back", "muscle_group": "Back"},
    {"name": "Doorway / Towel Row", "aliases": "Home, Inverted Row, Bodyweight Row", "muscle_group": "Back"},
    {"name": "Reverse Snow Angels", "aliases": "Home, Prone Back Fly, Posture", "muscle_group": "Back"},
    # Shoulders
    {"name": "Overhead Barbell Press", "aliases": "Shoulder Press, OHP, Military Press", "muscle_group": "Shoulders"},
    {"name": "Seated Dumbbell Shoulder Press", "aliases": "DB Shoulder Press, Dumbbell Overhead Press", "muscle_group": "Shoulders"},
    {"name": "Dumbbell Lateral Raises", "aliases": "Lateral Raises, Side Raises, Side Lateral Raise", "muscle_group": "Shoulders"},
    {"name": "Cable Lateral Raises", "aliases": "Single Arm Cable Lateral Raise", "muscle_group": "Shoulders"},
    {"name": "Rear Delt Fly", "aliases": "Reverse Pec Deck, Bent Over Lateral Raise", "muscle_group": "Shoulders"},
    {"name": "Arnold Press", "aliases": "Dumbbell Arnold Press", "muscle_group": "Shoulders"},
    {"name": "Barbell Shrugs", "aliases": "Dumbbell Shrugs, Trap Shrugs", "muscle_group": "Shoulders"},
    {"name": "Pike Push-Ups", "aliases": "Home, Bodyweight Shoulder Press", "muscle_group": "Shoulders"},
    {"name": "Arm Circles & Y-T-W Raises", "aliases": "Home, Bodyweight Shoulder Mobility", "muscle_group": "Shoulders"},
    # Biceps
    {"name": "Barbell Curl", "aliases": "Standing Barbell Bicep Curl, Straight Bar Curl", "muscle_group": "Biceps"},
    {"name": "EZ-Bar Curl", "aliases": "EZ Curl, Preacher EZ Bar Curl", "muscle_group": "Biceps"},
    {"name": "Hammer Curl", "aliases": "Dumbbell Hammer Curl, Rope Hammer Curl", "muscle_group": "Biceps"},
    {"name": "Incline Dumbbell Curl", "aliases": "Incline Bicep Curl, Seated Incline Curl", "muscle_group": "Biceps"},
    {"name": "Preacher Curl", "aliases": "Machine Preacher Curl, Scott Curl", "muscle_group": "Biceps"},
    {"name": "Cable Bicep Curl", "aliases": "Straight Bar Cable Curl", "muscle_group": "Biceps"},
    {"name": "Backpack / Towel Bicep Curl", "aliases": "Home, Household Weight Curl, Resistance Band Curl", "muscle_group": "Biceps"},
    # Triceps
    {"name": "Tricep Rope Pushdown", "aliases": "Cable Tricep Pushdown, Rope Pulldown", "muscle_group": "Triceps"},
    {"name": "Overhead Tricep Extension", "aliases": "Dumbbell Overhead Extension, Cable Overhead Tricep", "muscle_group": "Triceps"},
    {"name": "Skull Crushers", "aliases": "Lying Tricep Extension, EZ Bar Skullcrusher", "muscle_group": "Triceps"},
    {"name": "Close-Grip Bench Press", "aliases": "CGBP, Narrow Grip Bench Press", "muscle_group": "Triceps"},
    {"name": "Tricep Bench Dips", "aliases": "Weighted Bench Dips, Tricep Dips", "muscle_group": "Triceps"},
    {"name": "Chair Tricep Dips", "aliases": "Home, Bodyweight Bench Dips, Couch Dips", "muscle_group": "Triceps"},
    # Legs
    {"name": "Barbell Back Squat", "aliases": "Squats, Back Squat, High Bar Squat", "muscle_group": "Legs"},
    {"name": "Leg Press", "aliases": "45-Degree Leg Press, Sled Leg Press", "muscle_group": "Legs"},
    {"name": "Leg Extension", "aliases": "Quad Extension, Seated Leg Extension", "muscle_group": "Legs"},
    {"name": "Seated Leg Curl", "aliases": "Leg Curl, Lying Hamstring Curl, Hamstring Curl", "muscle_group": "Legs"},
    {"name": "Romanian Deadlift", "aliases": "RDL, Stiff-Leg Deadlift, Dumbbell RDL", "muscle_group": "Legs"},
    {"name": "Bulgarian Split Squat", "aliases": "Home, Split Squat, Dumbbell Split Squat", "muscle_group": "Legs"},
    {"name": "Walking Lunges", "aliases": "Home, Dumbbell Lunges, Forward Lunges", "muscle_group": "Legs"},
    {"name": "Standing Calf Raises", "aliases": "Calf Raises, Seated Calf Raise, Machine Calf Raise", "muscle_group": "Legs"},
    {"name": "Bodyweight Squats", "aliases": "Home, Air Squats, Free Squats", "muscle_group": "Legs"},
    {"name": "Glute Bridges", "aliases": "Home, Floor Hip Thrust, Bodyweight Glutes", "muscle_group": "Legs"},
    {"name": "Wall Sit", "aliases": "Home, Isometric Squat Hold, Quad Endurance", "muscle_group": "Legs"},
    {"name": "Reverse Lunges", "aliases": "Home, Bodyweight Lunges, Home Leg Exercise", "muscle_group": "Legs"},
    {"name": "Single-Leg Calf Raises", "aliases": "Home, Stair Calf Raise, Bodyweight Calf", "muscle_group": "Legs"},
    # Abs/Core
    {"name": "Hanging Leg Raises", "aliases": "Hanging Knee Raise, Captain's Chair Leg Raise", "muscle_group": "Abs/Core"},
    {"name": "Cable Crunch", "aliases": "Kneeling Rope Crunch, Weighted Crunch", "muscle_group": "Abs/Core"},
    {"name": "Plank", "aliases": "Home, Forearm Plank, Weighted Plank", "muscle_group": "Abs/Core"},
    {"name": "Ab Wheel Rollout", "aliases": "Ab Roller, Barbell Rollout", "muscle_group": "Abs/Core"},
    {"name": "Bicycle Crunches", "aliases": "Home, Floor Ab Crunch, Obliques", "muscle_group": "Abs/Core"},
    {"name": "Lying Leg Raises", "aliases": "Home, Floor Leg Raises, Lower Abs", "muscle_group": "Abs/Core"},
    {"name": "Mountain Climbers", "aliases": "Home, Core Cardio, Floor Climbers", "muscle_group": "Abs/Core"},
    {"name": "Russian Twists", "aliases": "Home, Seated Core Twist, Obliques", "muscle_group": "Abs/Core"},
    # Forearms
    {"name": "Wrist Curl", "aliases": "Barbell Wrist Curl, Dumbbell Wrist Curl", "muscle_group": "Forearms"},
    {"name": "Reverse Barbell Curl", "aliases": "Reverse EZ Curl, Forearm Curl", "muscle_group": "Forearms"},
    {"name": "Farmer's Walk", "aliases": "Farmer Carry, Heavy Dumbbell Hold", "muscle_group": "Forearms"},
    # Cardio
    {"name": "Treadmill Incline Walk", "aliases": "Incline Walking, Treadmill Walk, 12-3-30", "muscle_group": "Cardio"},
    {"name": "Stationary Cycling", "aliases": "Spin Bike, Exercise Bike", "muscle_group": "Cardio"},
    {"name": "Rowing Machine", "aliases": "Ergometer Row, Concept2 Row", "muscle_group": "Cardio"},
    {"name": "Stair Climber", "aliases": "StairMaster, StepMill", "muscle_group": "Cardio"},
    {"name": "Jumping Jacks", "aliases": "Home, Star Jumps, Home Cardio Warmup", "muscle_group": "Cardio"},
    {"name": "Burpees", "aliases": "Home, Full Body HIIT, Bodyweight Conditioning", "muscle_group": "Cardio"},
    {"name": "High Knees", "aliases": "Home, Spot Jogging, Home Cardio", "muscle_group": "Cardio"},
    {"name": "Skipping / Jump Rope", "aliases": "Home, Rope Jump, Cardio", "muscle_group": "Cardio"},
]

SEED_FOOD_ITEMS = [
    {"name": "Chicken Breast (Cooked)", "default_quantity": 100.0, "default_unit": "g", "calories": 165.0, "protein_g": 31.0, "carbs_g": 0.0, "fat_g": 3.6, "fiber_g": 0.0},
    {"name": "Chicken Breast (Raw)", "default_quantity": 100.0, "default_unit": "g", "calories": 120.0, "protein_g": 22.5, "carbs_g": 0.0, "fat_g": 2.6, "fiber_g": 0.0},
    {"name": "Soya Chunks (Raw)", "default_quantity": 50.0, "default_unit": "g", "calories": 172.0, "protein_g": 26.0, "carbs_g": 16.5, "fat_g": 0.3, "fiber_g": 6.5},
    {"name": "Whole Egg", "default_quantity": 1.0, "default_unit": "pieces", "calories": 72.0, "protein_g": 6.3, "carbs_g": 0.4, "fat_g": 4.8, "fiber_g": 0.0},
    {"name": "Egg Whites", "default_quantity": 100.0, "default_unit": "g", "calories": 52.0, "protein_g": 11.0, "carbs_g": 0.7, "fat_g": 0.2, "fiber_g": 0.0},
    {"name": "Whey Protein Scoop", "default_quantity": 1.0, "default_unit": "serving", "calories": 120.0, "protein_g": 24.0, "carbs_g": 3.0, "fat_g": 1.5, "fiber_g": 0.5},
    {"name": "Soy Protein Isolate Scoop", "default_quantity": 1.0, "default_unit": "serving", "calories": 110.0, "protein_g": 25.0, "carbs_g": 1.0, "fat_g": 0.5, "fiber_g": 0.5},
    {"name": "Creatine Monohydrate (5g)", "default_quantity": 1.0, "default_unit": "serving", "calories": 0.0, "protein_g": 0.0, "carbs_g": 0.0, "fat_g": 0.0, "fiber_g": 0.0},
    {"name": "Peanut Butter (1 Tbsp / Spoon)", "default_quantity": 1.0, "default_unit": "serving", "calories": 95.0, "protein_g": 4.0, "carbs_g": 3.2, "fat_g": 8.0, "fiber_g": 1.0},
    {"name": "Brown Bread (Slice)", "default_quantity": 1.0, "default_unit": "pieces", "calories": 75.0, "protein_g": 2.8, "carbs_g": 13.5, "fat_g": 1.0, "fiber_g": 1.8},
    {"name": "Banana", "default_quantity": 1.0, "default_unit": "pieces", "calories": 105.0, "protein_g": 1.3, "carbs_g": 27.0, "fat_g": 0.4, "fiber_g": 3.1},
    {"name": "Chapati / Roti", "default_quantity": 1.0, "default_unit": "pieces", "calories": 105.0, "protein_g": 3.0, "carbs_g": 20.0, "fat_g": 1.5, "fiber_g": 2.5},
    {"name": "Jowar Bhakri (Jwari)", "default_quantity": 1.0, "default_unit": "pieces", "calories": 140.0, "protein_g": 4.0, "carbs_g": 29.0, "fat_g": 1.0, "fiber_g": 3.5},
    {"name": "Idli", "default_quantity": 1.0, "default_unit": "pieces", "calories": 58.0, "protein_g": 2.0, "carbs_g": 12.0, "fat_g": 0.3, "fiber_g": 0.8},
    {"name": "Cooked White Rice", "default_quantity": 100.0, "default_unit": "g", "calories": 130.0, "protein_g": 2.7, "carbs_g": 28.0, "fat_g": 0.3, "fiber_g": 0.4},
    {"name": "Daliya / Broken Wheat (Raw)", "default_quantity": 50.0, "default_unit": "g", "calories": 175.0, "protein_g": 6.0, "carbs_g": 36.5, "fat_g": 0.8, "fiber_g": 5.5},
    {"name": "Rolled Oats", "default_quantity": 50.0, "default_unit": "g", "calories": 190.0, "protein_g": 6.8, "carbs_g": 33.0, "fat_g": 3.5, "fiber_g": 5.0},
    {"name": "Baingan / Brinjal Sabji", "default_quantity": 1.0, "default_unit": "serving", "calories": 140.0, "protein_g": 2.5, "carbs_g": 12.0, "fat_g": 9.0, "fiber_g": 4.0},
    {"name": "Bhindi / Okra Sabji", "default_quantity": 1.0, "default_unit": "serving", "calories": 150.0, "protein_g": 3.0, "carbs_g": 13.0, "fat_g": 9.5, "fiber_g": 4.5},
    {"name": "Mixed Veg Sabji", "default_quantity": 1.0, "default_unit": "serving", "calories": 155.0, "protein_g": 3.5, "carbs_g": 16.0, "fat_g": 8.5, "fiber_g": 4.0},
    {"name": "Fresh Salad (Cucumber/Tomato)", "default_quantity": 100.0, "default_unit": "g", "calories": 22.0, "protein_g": 1.0, "carbs_g": 4.5, "fat_g": 0.2, "fiber_g": 1.5},
    {"name": "Curd / Dahi (Plain)", "default_quantity": 100.0, "default_unit": "g", "calories": 62.0, "protein_g": 3.5, "carbs_g": 4.5, "fat_g": 3.2, "fiber_g": 0.0},
    {"name": "Greek Yogurt", "default_quantity": 150.0, "default_unit": "g", "calories": 90.0, "protein_g": 15.0, "carbs_g": 5.0, "fat_g": 0.5, "fiber_g": 0.0},
    {"name": "Tofu (Firm)", "default_quantity": 100.0, "default_unit": "g", "calories": 144.0, "protein_g": 15.8, "carbs_g": 2.8, "fat_g": 8.7, "fiber_g": 1.2},
    {"name": "Paneer (Low Fat)", "default_quantity": 100.0, "default_unit": "g", "calories": 265.0, "protein_g": 18.0, "carbs_g": 3.0, "fat_g": 20.0, "fiber_g": 0.0},
    {"name": "Mutton (Cooked)", "default_quantity": 100.0, "default_unit": "g", "calories": 235.0, "protein_g": 25.0, "carbs_g": 0.0, "fat_g": 14.5, "fiber_g": 0.0},
    {"name": "Mutton (Raw)", "default_quantity": 100.0, "default_unit": "g", "calories": 143.0, "protein_g": 20.6, "carbs_g": 0.0, "fat_g": 6.0, "fiber_g": 0.0},
    {"name": "Fish (Cooked)", "default_quantity": 100.0, "default_unit": "g", "calories": 145.0, "protein_g": 22.0, "carbs_g": 0.0, "fat_g": 5.8, "fiber_g": 0.0},
    {"name": "Fish (Raw)", "default_quantity": 100.0, "default_unit": "g", "calories": 110.0, "protein_g": 20.0, "carbs_g": 0.0, "fat_g": 3.0, "fiber_g": 0.0},
    {"name": "Water (1 Liter)", "default_quantity": 1.0, "default_unit": "serving", "calories": 0.0, "protein_g": 0.0, "carbs_g": 0.0, "fat_g": 0.0, "fiber_g": 0.0},
    {"name": "Peanut Butter", "default_quantity": 15.0, "default_unit": "g", "calories": 94.0, "protein_g": 4.0, "carbs_g": 3.0, "fat_g": 8.0, "fiber_g": 1.0},
]


def seed_defaults(db: Session) -> None:
    """Idempotently seed pre-populated global exercises and starter food items."""
    existing_exercises = {
        ex.name.lower(): ex
        for ex in db.scalars(select(Exercise).where(Exercise.user_id.is_(None))).all()
    }
    for item in SEED_EXERCISES:
        key = item["name"].lower()
        if key not in existing_exercises:
            db.add(Exercise(user_id=None, is_custom=False, **item))
        elif existing_exercises[key].aliases != item.get("aliases"):
            existing_exercises[key].aliases = item.get("aliases")

    existing_foods = {
        row[0].lower()
        for row in db.execute(select(FoodItem.name).where(FoodItem.user_id.is_(None))).all()
    }
    for food in SEED_FOOD_ITEMS:
        if food["name"].lower() not in existing_foods:
            db.add(FoodItem(user_id=None, **food))

    db.commit()
