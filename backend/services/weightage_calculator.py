from typing import List, Dict, Any

def calculate_topic_weightages(questions: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Calculates topic frequencies and percentage marks weightage.
    Input: List of dicts, each with 'predicted_topic' and 'marks'.
    Returns: List of dicts, each with 'topic', 'frequency', and 'percentage'.
    """
    if not questions:
        return []

    
    total_marks = sum(q.get("marks", 10) for q in questions)
    if total_marks == 0:
        total_marks = 1  

    
    topic_data = {}
    for q in questions:
        predicted_topic = q.get("predicted_topic", "General / Unclassified")
        topics = [t.strip() for t in predicted_topic.split(",") if t.strip()]
        if not topics:
            topics = ["General / Unclassified"]
        marks = q.get("marks", 10)
        for topic in topics:
            if topic not in topic_data:
                topic_data[topic] = {"frequency": 0, "marks": 0}
            topic_data[topic]["frequency"] += 1
            topic_data[topic]["marks"] += marks

    
    results = []
    for topic, stats in topic_data.items():
        percentage = round((stats["marks"] / total_marks) * 100, 2)
        results.append({
            "topic": topic,
            "frequency": stats["frequency"],
            "percentage": percentage
        })

    
    results.sort(key=lambda x: x["percentage"], reverse=True)
    return results
