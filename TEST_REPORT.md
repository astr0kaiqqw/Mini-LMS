# Mini-LMS — Test Report

## 1. Project Information

- Project: Mini-LMS
- Testing Area: Backend and Database Testing
- Database: PostgreSQL 17
- Testing Framework: pytest
- Python Version: 3.13.0

## 2. Testing Summary

The purpose of testing was to verify application API functionality, database integrity, constraints, relationships, and data validation.

Tests were performed using an isolated QA database: `mini_lms_test_qa`.

## 3. Test Execution Results

| Test Suite | Total | Passed | Failed | Skipped |
|---|---:|---:|---:|---:|
| Baseline tests | 81 | 5 | 0 | 76 |
| Database tests | 23 | 23 | 0 | 0 |
| **Total** | **104** | **28** | **0** | **76** |

### Database Test Results

All 23 database tests passed.

Tested:
- Database seed idempotency
- Unique email constraint
- Invalid role foreign key
- User validation
- Role validation
- Profile cascade deletion
- Content seed idempotency
- Course, module and lesson constraints
- Foreign key constraints
- Content ordering
- Course deletion behavior

## 4. Defects

No failures were detected in the executed tests.

76 tests were skipped in the baseline run because database testing required a configured test environment.

## 5. Conclusion

A total of 28 tests passed successfully across the baseline and database test runs.

Database tests were executed using a separate QA database to avoid affecting the main project database.

The executed tests confirmed the correctness of database constraints, validation, relationships, and data integrity.
