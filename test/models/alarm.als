sig Alarm { enabled: lone Alarm }
run enabledAlarm { some enabled and some a: Alarm | a.enabled = a } for 2
