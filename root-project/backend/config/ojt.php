<?php

return [
    'max_file_kb' => (int) env('OJT_MAX_FILE_KB', 5120),
    'daily_credit_limit' => 480,
    'unpaid_break_minutes_by_program' => [],
    'at_risk_gap' => 10,
    'critical_gap' => 25,
    'at_risk_overdue' => 1,
    'critical_overdue' => 2,
    'critical_inactive_days' => 5,
];
