CREATE EXTENSION IF NOT EXISTS vector;

-- Separate database for the PHPUnit suite, which wipes whatever it connects to.
CREATE DATABASE banklens_test;
