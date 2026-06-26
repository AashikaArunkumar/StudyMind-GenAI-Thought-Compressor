from agents.base_agent import BaseAgent
from database.mongo import get_database
from typing import Dict, Any, List
from datetime import datetime, timedelta
import calendar

class FocusAgent(BaseAgent):
    def __init__(self):
        super().__init__(name="FocusAgent")

    async def process(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Manages focus sessions: log_session, get_stats, get_summary
        """
        action = data.get('payload', {}).get('action') 
        if not action:
            action = data.get('action') 
        
        payload = data.get('payload', data)

        if action == "log_session":
            return await self.log_session(payload)
        elif action == "get_stats":
            return await self.get_stats(payload)
        elif action == "get_summary":
            return await self.get_summary(payload)
        else:
            return {"status": "error", "message": f"Unknown action: {action}"}

    async def log_session(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        user_id = payload.get('user_id')
        task = payload.get('task')
        duration = payload.get('duration_minutes')
        
        if not user_id or not duration:
            return {"status": "error", "message": "Missing user_id or duration"}

        db = await get_database()
        session_record = {
            "user_id": user_id,
            "task": task,
            "duration_minutes": duration,
            "timestamp": datetime.utcnow()
        }
        
        res = await db.focus_sessions.insert_one(session_record)
        return {"status": "success", "session_id": str(res.inserted_id)}

    async def get_stats(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        user_id = payload.get('user_id')
        db = await get_database()
        
        pipeline = [
            {"$match": {"user_id": user_id}},
            {"$group": {"_id": None, "total_minutes": {"$sum": "$duration_minutes"}, "count": {"$sum": 1}}}
        ]
        
        cursor = db.focus_sessions.aggregate(pipeline)
        stats = {"total_minutes": 0, "session_count": 0}
        
        async for doc in cursor:
            stats['total_minutes'] = doc['total_minutes']
            stats['session_count'] = doc['count']
            
        return {"status": "success", "stats": stats}

    async def get_summary(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        user_id = payload.get('user_id')
        if not user_id:
            return {"status": "error", "message": "Missing user_id"}
            
        db = await get_database()
        
        # 1. Calculate Total Time (All Time or This Month? UI says "This month")
        # Let's filter by start of current month
        ist_offset = timedelta(hours=5, minutes=30)
        now_utc = datetime.utcnow()
        now = now_utc + ist_offset
        start_of_month = datetime(now.year, now.month, 1)
        start_of_month_utc = start_of_month - ist_offset
        
        pipeline_total = [
            {"$match": {
                "user_id": user_id,
                "timestamp": {"$gte": start_of_month_utc}
            }},
            {"$group": {"_id": None, "total_minutes": {"$sum": "$duration_minutes"}}}
        ]
        
        total_mins = 0
        async for doc in db.focus_sessions.aggregate(pipeline_total):
            total_mins = doc.get("total_minutes", 0)
            
        hours = total_mins // 60
        mins = total_mins % 60
        total_time_str = f"{hours}h {mins}m"
        
        # 2. Count Topics (Actual count)
        topics_count = await db.compressed_notes.count_documents({"user_id": user_id})
        
        # 3. Weekly Data (Last 7 days)
        start_date = now - timedelta(days=6) # 7 days including today
        start_date = start_date.replace(hour=0, minute=0, second=0, microsecond=0)
        start_date_utc = start_date - ist_offset
        
        pipeline_weekly = [
            {"$match": {
                "user_id": user_id,
                "timestamp": {"$gte": start_date}
            }},
            {"$project": {
                "day_of_week": {"$dayOfWeek": "$timestamp"}, # 1=Sun, 7=Sat
                "duration_hours": {"$divide": ["$duration_minutes", 60]},
                "timestamp": 1
            }},
            {"$group": {
                "_id": "$day_of_week",
                "hours": {"$sum": "$duration_hours"}
            }}
        ]
        
        # Initialize map for Mon-Sun (Mon=0 in python calendar, MongoDB 1=Sun, 2=Mon)
        # We need to return an ordered list for the chart
        # Chart expects: name (e.g. 'Mon') and value (hours)
        # Let's align with the last 7 days dynamically
        
        weekly_map = {}
        async for doc in db.focus_sessions.aggregate(pipeline_weekly):
            # MongoDB $dayOfWeek: 1=Sun, 2=Mon, ..., 7=Sat
            day_idx = doc["_id"]
            # Map 1->Sun, 2->Mon etc.
            day_name = calendar.day_abbr[day_idx - 2 if day_idx > 1 else 6] 
            weekly_map[day_idx] = doc["hours"]

        # Generate last 7 days labels
        weekly_data = []
        for i in range(7):
            d = now - timedelta(days=6-i)
            # Mongo day index: Sunday=1, Monday=2... Saturday=7
            # python isoweekday: Mon=1...Sun=7. 
            # Let's just use the date to get the name
            day_name = d.strftime("%a") # Mon, Tue
            # We need to match with what we stored in weekly_map. 
            # Note: The aggregation groups by day of week, so if we span 2 mondays it might group them. 
            # Ideally we group by Day of Year or Date only to be precise.
            # Simplified: Use python loop for last 7 days and query or filter in memory if volume is low.
            # actually aggregation is better. 
            # Let's fix the pipeline to group by date string YYYY-MM-DD
            pass

        # Reworking Weekly Pipeline for correctness
        pipeline_weekly_v2 = [
             {"$match": {
                "user_id": user_id,
                "timestamp": {"$gte": start_date_utc}
            }},
            {"$group": {
                "_id": {
                    "$dateToString": { "format": "%Y-%m-%d", "date": "$timestamp", "timezone": "+05:30" }
                },
                "total_minutes": {"$sum": "$duration_minutes"}
            }}
        ]
        
        daily_sums = {}
        async for doc in db.focus_sessions.aggregate(pipeline_weekly_v2):
            daily_sums[doc["_id"]] = doc["total_minutes"] / 60.0
            
        weekly_data = []
        for i in range(7):
             d = now - timedelta(days=6-i)
             key = d.strftime("%Y-%m-%d")
             label = d.strftime("%a")
             weekly_data.append({
                 "day": label,
                 "hours": round(daily_sums.get(key, 0), 1)
             })

        # 4. Mastery Analysis
        # Fetch quiz results
        pipeline_mastery = [
            {"$match": {"user_id": user_id}},
            {"$group": {
                "_id": "$topic", # Group by Topic
                "avg_score": {"$avg": "$percentage"},
                "count": {"$sum": 1}
            }}
        ]
        
        subject_scores = []
        total_score_sum = 0
        total_quizzes = 0
        
        async for doc in db.quiz_results.aggregate(pipeline_mastery):
            topic = doc.get("_id") or "General"
            score = doc.get("avg_score", 0)
            count = doc.get("count", 0)
            
            subject_scores.append({
                "name": topic, 
                "subject": "General", # We don't have subject in quiz_results yet, assume General
                "score": round(score, 1)
            })
            total_score_sum += (score * count)
            total_quizzes += count
            
        overall_mastery = 0
        if total_quizzes > 0:
            overall_mastery = int(total_score_sum / total_quizzes)
            
        # Strengths & Weaknesses
        sorted_scores = sorted(subject_scores, key=lambda x: x['score'], reverse=True)
        strengths = sorted_scores[:3]
        weaknesses = sorted_scores[-3:][::-1] if len(sorted_scores) > 3 else []
        
        # 5. Streak (Simple: consecutive days with sessions ending today)
        # Check sessions
        # Get unique dates of sessions descending
        pipeline_streak = [
            {"$match": {"user_id": user_id}},
            {"$project": {
                "date": {"$dateToString": {"format": "%Y-%m-%d", "date": "$timestamp", "timezone": "+05:30"}}
            }},
            {"$group": {"_id": "$date"}},
            {"$sort": {"_id": -1}},
            {"$limit": 30} 
        ]
        
        active_dates = []
        async for doc in db.focus_sessions.aggregate(pipeline_streak):
            active_dates.append(doc["_id"])
            
        # Also check quiz dates?
        # For simplicity, let's stick to focus sessions or merge both lists.
        # Merging quiz dates too for completeness
        pipeline_quiz_streak = [
             {"$match": {"user_id": user_id}},
             {"$project": {
                "date": {"$dateToString": {"format": "%Y-%m-%d", "date": "$taken_at", "timezone": "+05:30"}}
            }},
            {"$group": {"_id": "$date"}},
            {"$sort": {"_id": -1}},
             {"$limit": 30}
        ]
        async for doc in db.quiz_results.aggregate(pipeline_quiz_streak):
            if doc["_id"] not in active_dates:
                active_dates.append(doc["_id"])
        
        active_dates.sort(reverse=True)
        
        streak = 0
        if active_dates:
            # Check if today or yesterday is active
            today_str = now.strftime("%Y-%m-%d")
            yesterday_str = (now - timedelta(days=1)).strftime("%Y-%m-%d")
            
            if active_dates[0] == today_str:
                streak = 1
                current_check = now - timedelta(days=1)
                idx = 1
            elif active_dates[0] == yesterday_str:
                streak = 1 # Started yesterday, implies today isn't done but streak is kept alive? 
                # Usually streak means consecutive days up to now. If I practiced yesterday, I have a 1 day streak
                current_check = now - timedelta(days=2)
                idx = 1
            else:
                streak = 0 # Streak broken
                idx = 0
                
            if streak > 0:
                while idx < len(active_dates):
                    target = current_check.strftime("%Y-%m-%d")
                    if active_dates[idx] == target:
                        streak += 1
                        current_check = current_check - timedelta(days=1)
                        idx += 1
                    else:
                         # If we skipped a day that isn't in active_dates
                         # Check if active_dates[idx] is OLDER than target?
                         # Yes, because sorted desc. 
                         # If active_dates[idx] < target, we missed 'target'. Break.
                         break

        return {
            "status": "success",
            "mastery": overall_mastery,
            "streak": streak,
            "total_time": total_time_str,
            "topics_count": topics_count,
            "weekly_data": weekly_data,
            "strengths": strengths,
            "weaknesses": weaknesses,
            "subject_mastery": sorted_scores,  # Sending all for full chart if needed
            "teacher_insight": "Your consistency is key. Keep logging study sessions and taking quizzes to improve your metrics."
        }
