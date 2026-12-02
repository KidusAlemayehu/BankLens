--
-- PostgreSQL database dump
--

\restrict EE6tYITUVfAZhOa7RJEhW62E8mwLiiLvuPvPkETNgLCLiD4rfmczPWAA7DFtdI5

-- Dumped from database version 16.16 (Debian 16.16-1.pgdg12+1)
-- Dumped by pg_dump version 16.16 (Debian 16.16-1.pgdg12+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.report_pages DROP CONSTRAINT IF EXISTS report_pages_annual_report_id_foreign;
ALTER TABLE IF EXISTS ONLY public.metric_evidence DROP CONSTRAINT IF EXISTS metric_evidence_financial_metric_id_foreign;
ALTER TABLE IF EXISTS ONLY public.metric_evidence DROP CONSTRAINT IF EXISTS metric_evidence_annual_report_id_foreign;
ALTER TABLE IF EXISTS ONLY public.ingestion_jobs DROP CONSTRAINT IF EXISTS ingestion_jobs_annual_report_id_foreign;
ALTER TABLE IF EXISTS ONLY public.financial_metrics DROP CONSTRAINT IF EXISTS financial_metrics_metric_definition_id_foreign;
ALTER TABLE IF EXISTS ONLY public.financial_metrics DROP CONSTRAINT IF EXISTS financial_metrics_bank_id_foreign;
ALTER TABLE IF EXISTS ONLY public.financial_metrics DROP CONSTRAINT IF EXISTS financial_metrics_annual_report_id_foreign;
ALTER TABLE IF EXISTS ONLY public.document_chunks DROP CONSTRAINT IF EXISTS document_chunks_bank_id_foreign;
ALTER TABLE IF EXISTS ONLY public.document_chunks DROP CONSTRAINT IF EXISTS document_chunks_annual_report_id_foreign;
ALTER TABLE IF EXISTS ONLY public.chat_messages DROP CONSTRAINT IF EXISTS chat_messages_chat_conversation_id_foreign;
ALTER TABLE IF EXISTS ONLY public.api_tokens DROP CONSTRAINT IF EXISTS api_tokens_user_id_foreign;
ALTER TABLE IF EXISTS ONLY public.annual_reports DROP CONSTRAINT IF EXISTS annual_reports_uploaded_by_foreign;
ALTER TABLE IF EXISTS ONLY public.annual_reports DROP CONSTRAINT IF EXISTS annual_reports_bank_id_foreign;
DROP INDEX IF EXISTS public.sessions_user_id_index;
DROP INDEX IF EXISTS public.sessions_last_activity_index;
DROP INDEX IF EXISTS public.report_pages_annual_report_id_char_count_index;
DROP INDEX IF EXISTS public.metric_evidence_annual_report_id_page_number_index;
DROP INDEX IF EXISTS public.jobs_queue_index;
DROP INDEX IF EXISTS public.ingestion_jobs_annual_report_id_status_index;
DROP INDEX IF EXISTS public.financial_metrics_metric_definition_id_verification_status_inde;
DROP INDEX IF EXISTS public.financial_metrics_bank_id_financial_year_label_index;
DROP INDEX IF EXISTS public.failed_jobs_connection_queue_failed_at_index;
DROP INDEX IF EXISTS public.document_chunks_embedding_hnsw_idx;
DROP INDEX IF EXISTS public.document_chunks_content_hash_embedding_model_index;
DROP INDEX IF EXISTS public.document_chunks_bank_id_financial_year_label_index;
DROP INDEX IF EXISTS public.chat_messages_chat_conversation_id_created_at_index;
DROP INDEX IF EXISTS public.cache_locks_expiration_index;
DROP INDEX IF EXISTS public.cache_expiration_index;
DROP INDEX IF EXISTS public.annual_reports_source_type_index;
DROP INDEX IF EXISTS public.annual_reports_sha256_index;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_pkey;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_email_unique;
ALTER TABLE IF EXISTS ONLY public.sessions DROP CONSTRAINT IF EXISTS sessions_pkey;
ALTER TABLE IF EXISTS ONLY public.report_pages DROP CONSTRAINT IF EXISTS report_pages_pkey;
ALTER TABLE IF EXISTS ONLY public.report_pages DROP CONSTRAINT IF EXISTS report_pages_annual_report_id_page_number_unique;
ALTER TABLE IF EXISTS ONLY public.password_reset_tokens DROP CONSTRAINT IF EXISTS password_reset_tokens_pkey;
ALTER TABLE IF EXISTS ONLY public.migrations DROP CONSTRAINT IF EXISTS migrations_pkey;
ALTER TABLE IF EXISTS ONLY public.metric_evidence DROP CONSTRAINT IF EXISTS metric_evidence_pkey;
ALTER TABLE IF EXISTS ONLY public.metric_definitions DROP CONSTRAINT IF EXISTS metric_definitions_pkey;
ALTER TABLE IF EXISTS ONLY public.metric_definitions DROP CONSTRAINT IF EXISTS metric_definitions_code_unique;
ALTER TABLE IF EXISTS ONLY public.jobs DROP CONSTRAINT IF EXISTS jobs_pkey;
ALTER TABLE IF EXISTS ONLY public.job_batches DROP CONSTRAINT IF EXISTS job_batches_pkey;
ALTER TABLE IF EXISTS ONLY public.ingestion_jobs DROP CONSTRAINT IF EXISTS ingestion_jobs_pkey;
ALTER TABLE IF EXISTS ONLY public.financial_metrics DROP CONSTRAINT IF EXISTS fm_report_metric_nature_basis_unique;
ALTER TABLE IF EXISTS ONLY public.financial_metrics DROP CONSTRAINT IF EXISTS financial_metrics_pkey;
ALTER TABLE IF EXISTS ONLY public.failed_jobs DROP CONSTRAINT IF EXISTS failed_jobs_uuid_unique;
ALTER TABLE IF EXISTS ONLY public.failed_jobs DROP CONSTRAINT IF EXISTS failed_jobs_pkey;
ALTER TABLE IF EXISTS ONLY public.document_chunks DROP CONSTRAINT IF EXISTS document_chunks_pkey;
ALTER TABLE IF EXISTS ONLY public.document_chunks DROP CONSTRAINT IF EXISTS dc_report_page_chunk_unique;
ALTER TABLE IF EXISTS ONLY public.chat_messages DROP CONSTRAINT IF EXISTS chat_messages_pkey;
ALTER TABLE IF EXISTS ONLY public.chat_conversations DROP CONSTRAINT IF EXISTS chat_conversations_pkey;
ALTER TABLE IF EXISTS ONLY public.cache DROP CONSTRAINT IF EXISTS cache_pkey;
ALTER TABLE IF EXISTS ONLY public.cache_locks DROP CONSTRAINT IF EXISTS cache_locks_pkey;
ALTER TABLE IF EXISTS ONLY public.banks DROP CONSTRAINT IF EXISTS banks_slug_unique;
ALTER TABLE IF EXISTS ONLY public.banks DROP CONSTRAINT IF EXISTS banks_pkey;
ALTER TABLE IF EXISTS ONLY public.api_tokens DROP CONSTRAINT IF EXISTS api_tokens_token_hash_unique;
ALTER TABLE IF EXISTS ONLY public.api_tokens DROP CONSTRAINT IF EXISTS api_tokens_pkey;
ALTER TABLE IF EXISTS ONLY public.annual_reports DROP CONSTRAINT IF EXISTS annual_reports_report_key_unique;
ALTER TABLE IF EXISTS ONLY public.annual_reports DROP CONSTRAINT IF EXISTS annual_reports_pkey;
ALTER TABLE IF EXISTS public.users ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.report_pages ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.migrations ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.metric_evidence ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.metric_definitions ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.jobs ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.ingestion_jobs ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.financial_metrics ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.failed_jobs ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.document_chunks ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.chat_messages ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.chat_conversations ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.banks ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.api_tokens ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.annual_reports ALTER COLUMN id DROP DEFAULT;
DROP SEQUENCE IF EXISTS public.users_id_seq;
DROP TABLE IF EXISTS public.users;
DROP TABLE IF EXISTS public.sessions;
DROP SEQUENCE IF EXISTS public.report_pages_id_seq;
DROP TABLE IF EXISTS public.report_pages;
DROP TABLE IF EXISTS public.password_reset_tokens;
DROP SEQUENCE IF EXISTS public.migrations_id_seq;
DROP TABLE IF EXISTS public.migrations;
DROP SEQUENCE IF EXISTS public.metric_evidence_id_seq;
DROP TABLE IF EXISTS public.metric_evidence;
DROP SEQUENCE IF EXISTS public.metric_definitions_id_seq;
DROP TABLE IF EXISTS public.metric_definitions;
DROP SEQUENCE IF EXISTS public.jobs_id_seq;
DROP TABLE IF EXISTS public.jobs;
DROP TABLE IF EXISTS public.job_batches;
DROP SEQUENCE IF EXISTS public.ingestion_jobs_id_seq;
DROP TABLE IF EXISTS public.ingestion_jobs;
DROP SEQUENCE IF EXISTS public.financial_metrics_id_seq;
DROP TABLE IF EXISTS public.financial_metrics;
DROP SEQUENCE IF EXISTS public.failed_jobs_id_seq;
DROP TABLE IF EXISTS public.failed_jobs;
DROP SEQUENCE IF EXISTS public.document_chunks_id_seq;
DROP TABLE IF EXISTS public.document_chunks;
DROP SEQUENCE IF EXISTS public.chat_messages_id_seq;
DROP TABLE IF EXISTS public.chat_messages;
DROP SEQUENCE IF EXISTS public.chat_conversations_id_seq;
DROP TABLE IF EXISTS public.chat_conversations;
DROP TABLE IF EXISTS public.cache_locks;
DROP TABLE IF EXISTS public.cache;
DROP SEQUENCE IF EXISTS public.banks_id_seq;
DROP TABLE IF EXISTS public.banks;
DROP SEQUENCE IF EXISTS public.api_tokens_id_seq;
DROP TABLE IF EXISTS public.api_tokens;
DROP SEQUENCE IF EXISTS public.annual_reports_id_seq;
DROP TABLE IF EXISTS public.annual_reports;
DROP EXTENSION IF EXISTS vector;
--
-- Name: vector; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;


--
-- Name: EXTENSION vector; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION vector IS 'vector data type and ivfflat and hnsw access methods';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: annual_reports; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.annual_reports (
    id bigint NOT NULL,
    bank_id bigint NOT NULL,
    report_key character varying(96) NOT NULL,
    title character varying(255) NOT NULL,
    financial_year_label character varying(32),
    period_start date,
    period_end date,
    currency_code character varying(8),
    unit_scale character varying(32) DEFAULT 'thousands'::character varying NOT NULL,
    reporting_basis character varying(32) DEFAULT 'bank_only'::character varying NOT NULL,
    audit_status character varying(32) DEFAULT 'audited'::character varying NOT NULL,
    auditor_name character varying(255),
    source_url text,
    local_path character varying(255),
    sha256 character varying(64) NOT NULL,
    file_size_bytes bigint DEFAULT '0'::bigint NOT NULL,
    downloaded_at timestamp(0) without time zone,
    page_count integer DEFAULT 0 NOT NULL,
    extraction_status character varying(32) DEFAULT 'pending'::character varying NOT NULL,
    verification_status character varying(32) DEFAULT 'pending_review'::character varying NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    source_type character varying(32) DEFAULT 'seeded'::character varying NOT NULL,
    uploaded_by bigint,
    uploaded_at timestamp(0) without time zone,
    publication_date date,
    original_filename character varying(255),
    stored_filename character varying(255),
    storage_disk character varying(32),
    mime_type character varying(64),
    description text,
    indexed_at timestamp(0) without time zone
);


ALTER TABLE public.annual_reports OWNER TO banklens;

--
-- Name: annual_reports_id_seq; Type: SEQUENCE; Schema: public; Owner: banklens
--

CREATE SEQUENCE public.annual_reports_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.annual_reports_id_seq OWNER TO banklens;

--
-- Name: annual_reports_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: banklens
--

ALTER SEQUENCE public.annual_reports_id_seq OWNED BY public.annual_reports.id;


--
-- Name: api_tokens; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.api_tokens (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    name character varying(64) DEFAULT 'web-session'::character varying NOT NULL,
    token_hash character varying(64) NOT NULL,
    last_used_at timestamp(0) without time zone,
    expires_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


ALTER TABLE public.api_tokens OWNER TO banklens;

--
-- Name: api_tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: banklens
--

CREATE SEQUENCE public.api_tokens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.api_tokens_id_seq OWNER TO banklens;

--
-- Name: api_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: banklens
--

ALTER SEQUENCE public.api_tokens_id_seq OWNED BY public.api_tokens.id;


--
-- Name: banks; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.banks (
    id bigint NOT NULL,
    slug character varying(64) NOT NULL,
    name character varying(255) NOT NULL,
    short_name character varying(64) NOT NULL,
    country character varying(64) NOT NULL,
    currency_code character varying(8) NOT NULL,
    fiscal_year_end_month smallint NOT NULL,
    fiscal_year_end_day smallint NOT NULL,
    website_url character varying(255),
    notes text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


ALTER TABLE public.banks OWNER TO banklens;

--
-- Name: banks_id_seq; Type: SEQUENCE; Schema: public; Owner: banklens
--

CREATE SEQUENCE public.banks_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.banks_id_seq OWNER TO banklens;

--
-- Name: banks_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: banklens
--

ALTER SEQUENCE public.banks_id_seq OWNED BY public.banks.id;


--
-- Name: cache; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.cache (
    key character varying(255) NOT NULL,
    value text NOT NULL,
    expiration bigint NOT NULL
);


ALTER TABLE public.cache OWNER TO banklens;

--
-- Name: cache_locks; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.cache_locks (
    key character varying(255) NOT NULL,
    owner character varying(255) NOT NULL,
    expiration bigint NOT NULL
);


ALTER TABLE public.cache_locks OWNER TO banklens;

--
-- Name: chat_conversations; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.chat_conversations (
    id bigint NOT NULL,
    title character varying(255) DEFAULT 'New Financial Analysis'::character varying NOT NULL,
    bank_filter character varying(64),
    year_filter character varying(32),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


ALTER TABLE public.chat_conversations OWNER TO banklens;

--
-- Name: chat_conversations_id_seq; Type: SEQUENCE; Schema: public; Owner: banklens
--

CREATE SEQUENCE public.chat_conversations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.chat_conversations_id_seq OWNER TO banklens;

--
-- Name: chat_conversations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: banklens
--

ALTER SEQUENCE public.chat_conversations_id_seq OWNED BY public.chat_conversations.id;


--
-- Name: chat_messages; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.chat_messages (
    id bigint NOT NULL,
    chat_conversation_id bigint NOT NULL,
    role character varying(24) NOT NULL,
    content text NOT NULL,
    intent character varying(24),
    citations_json json,
    calculations_json json,
    metadata_json json,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


ALTER TABLE public.chat_messages OWNER TO banklens;

--
-- Name: chat_messages_id_seq; Type: SEQUENCE; Schema: public; Owner: banklens
--

CREATE SEQUENCE public.chat_messages_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.chat_messages_id_seq OWNER TO banklens;

--
-- Name: chat_messages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: banklens
--

ALTER SEQUENCE public.chat_messages_id_seq OWNED BY public.chat_messages.id;


--
-- Name: document_chunks; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.document_chunks (
    id bigint NOT NULL,
    bank_id bigint NOT NULL,
    annual_report_id bigint NOT NULL,
    financial_year_label character varying(32) NOT NULL,
    page_number integer NOT NULL,
    section_title character varying(255),
    chunk_index integer NOT NULL,
    chunk_type character varying(24) DEFAULT 'narrative'::character varying NOT NULL,
    content text NOT NULL,
    content_hash character varying(64) NOT NULL,
    embedding_model character varying(64),
    embedding_dimension smallint,
    metadata_json json,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    embedding public.vector(768)
);


ALTER TABLE public.document_chunks OWNER TO banklens;

--
-- Name: document_chunks_id_seq; Type: SEQUENCE; Schema: public; Owner: banklens
--

CREATE SEQUENCE public.document_chunks_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.document_chunks_id_seq OWNER TO banklens;

--
-- Name: document_chunks_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: banklens
--

ALTER SEQUENCE public.document_chunks_id_seq OWNED BY public.document_chunks.id;


--
-- Name: failed_jobs; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.failed_jobs (
    id bigint NOT NULL,
    uuid character varying(255) NOT NULL,
    connection character varying(255) NOT NULL,
    queue character varying(255) NOT NULL,
    payload text NOT NULL,
    exception text NOT NULL,
    failed_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.failed_jobs OWNER TO banklens;

--
-- Name: failed_jobs_id_seq; Type: SEQUENCE; Schema: public; Owner: banklens
--

CREATE SEQUENCE public.failed_jobs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.failed_jobs_id_seq OWNER TO banklens;

--
-- Name: failed_jobs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: banklens
--

ALTER SEQUENCE public.failed_jobs_id_seq OWNED BY public.failed_jobs.id;


--
-- Name: financial_metrics; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.financial_metrics (
    id bigint NOT NULL,
    bank_id bigint NOT NULL,
    annual_report_id bigint NOT NULL,
    metric_definition_id bigint NOT NULL,
    period_start date,
    period_end date,
    financial_year_label character varying(32),
    value_numeric numeric(22,4) NOT NULL,
    currency_code character varying(8),
    unit_scale character varying(32) DEFAULT 'thousands'::character varying NOT NULL,
    reporting_basis character varying(32) DEFAULT 'unknown'::character varying NOT NULL,
    value_type character varying(24) DEFAULT 'reported'::character varying NOT NULL,
    figure_nature character varying(32) DEFAULT 'current'::character varying NOT NULL,
    verification_status character varying(32) DEFAULT 'pending_review'::character varying NOT NULL,
    verified_at timestamp(0) without time zone,
    notes text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


ALTER TABLE public.financial_metrics OWNER TO banklens;

--
-- Name: financial_metrics_id_seq; Type: SEQUENCE; Schema: public; Owner: banklens
--

CREATE SEQUENCE public.financial_metrics_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.financial_metrics_id_seq OWNER TO banklens;

--
-- Name: financial_metrics_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: banklens
--

ALTER SEQUENCE public.financial_metrics_id_seq OWNED BY public.financial_metrics.id;


--
-- Name: ingestion_jobs; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.ingestion_jobs (
    id bigint NOT NULL,
    annual_report_id bigint NOT NULL,
    job_type character varying(32) DEFAULT 'full_pipeline'::character varying NOT NULL,
    status character varying(32) DEFAULT 'queued'::character varying NOT NULL,
    attempts smallint DEFAULT '0'::smallint NOT NULL,
    progress_percent smallint DEFAULT '0'::smallint NOT NULL,
    error_message text,
    started_at timestamp(0) without time zone,
    completed_at timestamp(0) without time zone,
    metadata_json json,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


ALTER TABLE public.ingestion_jobs OWNER TO banklens;

--
-- Name: ingestion_jobs_id_seq; Type: SEQUENCE; Schema: public; Owner: banklens
--

CREATE SEQUENCE public.ingestion_jobs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.ingestion_jobs_id_seq OWNER TO banklens;

--
-- Name: ingestion_jobs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: banklens
--

ALTER SEQUENCE public.ingestion_jobs_id_seq OWNED BY public.ingestion_jobs.id;


--
-- Name: job_batches; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.job_batches (
    id character varying(255) NOT NULL,
    name character varying(255) NOT NULL,
    total_jobs integer NOT NULL,
    pending_jobs integer NOT NULL,
    failed_jobs integer NOT NULL,
    failed_job_ids text NOT NULL,
    options text,
    cancelled_at integer,
    created_at integer NOT NULL,
    finished_at integer
);


ALTER TABLE public.job_batches OWNER TO banklens;

--
-- Name: jobs; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.jobs (
    id bigint NOT NULL,
    queue character varying(255) NOT NULL,
    payload text NOT NULL,
    attempts smallint NOT NULL,
    reserved_at integer,
    available_at integer NOT NULL,
    created_at integer NOT NULL
);


ALTER TABLE public.jobs OWNER TO banklens;

--
-- Name: jobs_id_seq; Type: SEQUENCE; Schema: public; Owner: banklens
--

CREATE SEQUENCE public.jobs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.jobs_id_seq OWNER TO banklens;

--
-- Name: jobs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: banklens
--

ALTER SEQUENCE public.jobs_id_seq OWNED BY public.jobs.id;


--
-- Name: metric_definitions; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.metric_definitions (
    id bigint NOT NULL,
    code character varying(64) NOT NULL,
    name character varying(255) NOT NULL,
    category character varying(32) NOT NULL,
    unit_type character varying(24) NOT NULL,
    formula_description text,
    definition_notes text,
    is_derived boolean DEFAULT false NOT NULL,
    higher_is_better boolean,
    display_order smallint DEFAULT '0'::smallint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


ALTER TABLE public.metric_definitions OWNER TO banklens;

--
-- Name: metric_definitions_id_seq; Type: SEQUENCE; Schema: public; Owner: banklens
--

CREATE SEQUENCE public.metric_definitions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.metric_definitions_id_seq OWNER TO banklens;

--
-- Name: metric_definitions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: banklens
--

ALTER SEQUENCE public.metric_definitions_id_seq OWNED BY public.metric_definitions.id;


--
-- Name: metric_evidence; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.metric_evidence (
    id bigint NOT NULL,
    financial_metric_id bigint NOT NULL,
    annual_report_id bigint NOT NULL,
    page_number integer NOT NULL,
    table_name character varying(255),
    original_label character varying(255) NOT NULL,
    raw_value_text character varying(255) NOT NULL,
    extraction_method character varying(32) DEFAULT 'verified_manual'::character varying NOT NULL,
    notes text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


ALTER TABLE public.metric_evidence OWNER TO banklens;

--
-- Name: metric_evidence_id_seq; Type: SEQUENCE; Schema: public; Owner: banklens
--

CREATE SEQUENCE public.metric_evidence_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.metric_evidence_id_seq OWNER TO banklens;

--
-- Name: metric_evidence_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: banklens
--

ALTER SEQUENCE public.metric_evidence_id_seq OWNED BY public.metric_evidence.id;


--
-- Name: migrations; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.migrations (
    id integer NOT NULL,
    migration character varying(255) NOT NULL,
    batch integer NOT NULL
);


ALTER TABLE public.migrations OWNER TO banklens;

--
-- Name: migrations_id_seq; Type: SEQUENCE; Schema: public; Owner: banklens
--

CREATE SEQUENCE public.migrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.migrations_id_seq OWNER TO banklens;

--
-- Name: migrations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: banklens
--

ALTER SEQUENCE public.migrations_id_seq OWNED BY public.migrations.id;


--
-- Name: password_reset_tokens; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.password_reset_tokens (
    email character varying(255) NOT NULL,
    token character varying(255) NOT NULL,
    created_at timestamp(0) without time zone
);


ALTER TABLE public.password_reset_tokens OWNER TO banklens;

--
-- Name: report_pages; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.report_pages (
    id bigint NOT NULL,
    annual_report_id bigint NOT NULL,
    page_number integer NOT NULL,
    text_content text,
    tables_json json,
    extraction_method character varying(32) DEFAULT 'pymupdf'::character varying NOT NULL,
    char_count integer DEFAULT 0 NOT NULL,
    warnings_json json,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


ALTER TABLE public.report_pages OWNER TO banklens;

--
-- Name: report_pages_id_seq; Type: SEQUENCE; Schema: public; Owner: banklens
--

CREATE SEQUENCE public.report_pages_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.report_pages_id_seq OWNER TO banklens;

--
-- Name: report_pages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: banklens
--

ALTER SEQUENCE public.report_pages_id_seq OWNED BY public.report_pages.id;


--
-- Name: sessions; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.sessions (
    id character varying(255) NOT NULL,
    user_id bigint,
    ip_address character varying(45),
    user_agent text,
    payload text NOT NULL,
    last_activity integer NOT NULL
);


ALTER TABLE public.sessions OWNER TO banklens;

--
-- Name: users; Type: TABLE; Schema: public; Owner: banklens
--

CREATE TABLE public.users (
    id bigint NOT NULL,
    name character varying(255) NOT NULL,
    email character varying(255) NOT NULL,
    email_verified_at timestamp(0) without time zone,
    password character varying(255) NOT NULL,
    remember_token character varying(100),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    role character varying(32) DEFAULT 'viewer'::character varying NOT NULL
);


ALTER TABLE public.users OWNER TO banklens;

--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: banklens
--

CREATE SEQUENCE public.users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.users_id_seq OWNER TO banklens;

--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: banklens
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: annual_reports id; Type: DEFAULT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.annual_reports ALTER COLUMN id SET DEFAULT nextval('public.annual_reports_id_seq'::regclass);


--
-- Name: api_tokens id; Type: DEFAULT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.api_tokens ALTER COLUMN id SET DEFAULT nextval('public.api_tokens_id_seq'::regclass);


--
-- Name: banks id; Type: DEFAULT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.banks ALTER COLUMN id SET DEFAULT nextval('public.banks_id_seq'::regclass);


--
-- Name: chat_conversations id; Type: DEFAULT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.chat_conversations ALTER COLUMN id SET DEFAULT nextval('public.chat_conversations_id_seq'::regclass);


--
-- Name: chat_messages id; Type: DEFAULT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.chat_messages ALTER COLUMN id SET DEFAULT nextval('public.chat_messages_id_seq'::regclass);


--
-- Name: document_chunks id; Type: DEFAULT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.document_chunks ALTER COLUMN id SET DEFAULT nextval('public.document_chunks_id_seq'::regclass);


--
-- Name: failed_jobs id; Type: DEFAULT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.failed_jobs ALTER COLUMN id SET DEFAULT nextval('public.failed_jobs_id_seq'::regclass);


--
-- Name: financial_metrics id; Type: DEFAULT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.financial_metrics ALTER COLUMN id SET DEFAULT nextval('public.financial_metrics_id_seq'::regclass);


--
-- Name: ingestion_jobs id; Type: DEFAULT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.ingestion_jobs ALTER COLUMN id SET DEFAULT nextval('public.ingestion_jobs_id_seq'::regclass);


--
-- Name: jobs id; Type: DEFAULT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.jobs ALTER COLUMN id SET DEFAULT nextval('public.jobs_id_seq'::regclass);


--
-- Name: metric_definitions id; Type: DEFAULT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.metric_definitions ALTER COLUMN id SET DEFAULT nextval('public.metric_definitions_id_seq'::regclass);


--
-- Name: metric_evidence id; Type: DEFAULT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.metric_evidence ALTER COLUMN id SET DEFAULT nextval('public.metric_evidence_id_seq'::regclass);


--
-- Name: migrations id; Type: DEFAULT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.migrations ALTER COLUMN id SET DEFAULT nextval('public.migrations_id_seq'::regclass);


--
-- Name: report_pages id; Type: DEFAULT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.report_pages ALTER COLUMN id SET DEFAULT nextval('public.report_pages_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Data for Name: annual_reports; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.annual_reports (id, bank_id, report_key, title, financial_year_label, period_start, period_end, currency_code, unit_scale, reporting_basis, audit_status, auditor_name, source_url, local_path, sha256, file_size_bytes, downloaded_at, page_count, extraction_status, verification_status, created_at, updated_at, source_type, uploaded_by, uploaded_at, publication_date, original_filename, stored_filename, storage_disk, mime_type, description, indexed_at) FROM stdin;
1	1	zemen-2021-22	Zemen Bank S.C. Annual Report 2021/22	2021/22	2021-07-01	2022-06-30	ETB	thousands	bank_only	audited	Independent Auditors (Zemen Bank FY 2021/22)	https://zemenbank.com/wp-content/uploads/2024/12/Annual-Report-2022_compressed.pdf	data/reports/zemen-bank/zemen_bank_2021_22.pdf	dda042c7a7fb634b406e7cc077bf25fcc076bfd9d9e976ce3dfdcb3637a47c20	9537580	2026-11-29 10:30:19	120	extracted	verified	2026-11-29 11:00:31	2026-11-29 11:07:37	seeded	\N	\N	\N	\N	\N	data_root	application/pdf	\N	\N
2	1	zemen-2022-23	Zemen Bank S.C. Annual Report 2022/23	2022/23	2022-07-01	2023-06-30	ETB	thousands	bank_only	audited	HST-Audit Limited Liability Partnership	https://zemenbank.com/wp-content/uploads/2026/04/2023.pdf	data/reports/zemen-bank/zemen_bank_2022_23.pdf	17e497a42929bf4258a6096ce0fbb00ba12c88be7e742b9c4d13f1039f55c32a	5127411	2026-11-29 10:30:38	130	extracted	verified	2026-11-29 11:00:32	2026-11-29 11:07:37	seeded	\N	\N	\N	\N	\N	data_root	application/pdf	\N	\N
3	1	zemen-2023-24	Zemen Bank S.C. Annual Report 2023/24	2023/24	2023-07-01	2024-06-30	ETB	thousands	bank_only	audited	HST-Audit Limited Liability Partnership	https://zemenbank.com/wp-content/uploads/2026/04/2024.pdf	data/reports/zemen-bank/zemen_bank_2023_24.pdf	c222e40f0545e7bcf0d2432b40fbfa4f1e745e25eabd9192dcd340bee70f098a	13160825	2026-11-29 10:31:51	69	extracted	verified	2026-11-29 11:00:33	2026-11-29 11:07:37	seeded	\N	\N	\N	\N	\N	data_root	application/pdf	\N	\N
4	2	coopbank-oromia-2021-22	Cooperative Bank of Oromia Annual Report 2021/22	2021/22	2021-07-01	2022-06-30	ETB	thousands	bank_only	audited	Tafesse, Shisema and Ayalew Certified Partnership	https://coopbankoromia.com.et/wp-content/uploads/2025/01/Cooperative-Bank-of-Oromia-Annual-Report-2021-2022.pdf	data/reports/coopbank-oromia/coopbank_oromia_2021_22.pdf	4eead5b07406057846d7ed5e4025a48ad7ed9cdd3a04dd6fd82cda4eae3cd3c5	15798997	2026-11-29 10:33:57	120	extracted	verified	2026-11-29 11:00:33	2026-11-29 11:07:37	seeded	\N	\N	\N	\N	\N	data_root	application/pdf	\N	\N
5	2	coopbank-oromia-2022-23	Cooperative Bank of Oromia Annual Report 2022/23	2022/23	2022-07-01	2023-06-30	ETB	thousands	bank_only	audited	Tafesse, Shisema and Ayalew Certified Partnership	https://coopbankoromia.com.et/wp-content/uploads/2025/01/Cooperative-Bank-of-Oromia-Annual-Report-2022-2023.pdf	data/reports/coopbank-oromia/coopbank_oromia_2022_23.pdf	2d53de366d82ac99a297bfbd8e1ff869c063b44641831cd492c1aace740c714f	8444765	2026-11-29 10:34:51	117	extracted	verified	2026-11-29 11:00:34	2026-11-29 11:07:37	seeded	\N	\N	\N	\N	\N	data_root	application/pdf	\N	\N
6	2	coopbank-oromia-2023-24	Cooperative Bank of Oromia Annual Report 2023/24	2023/24	2023-07-01	2024-06-30	ETB	thousands	bank_only	audited	Independent Auditors (Coopbank Oromia FY 2023/24)	https://coopbankoromia.com.et/wp-content/uploads/2025/02/Cooperative-Bank-of-Oromia-Annual-Report-2023-2024-2_compressed.pdf	data/reports/coopbank-oromia/coopbank_oromia_2023_24.pdf	4370034f3db8bf47482c80adb7aefc91f119ea5a452e5367fa73b061429fda39	17306849	2026-11-29 10:36:48	144	extracted	verified	2026-11-29 11:00:35	2026-11-29 11:07:37	seeded	\N	\N	\N	\N	\N	data_root	application/pdf	\N	\N
7	3	coopbank-kenya-2022	Co-operative Bank of Kenya Integrated Report 2022	2022	2022-01-01	2022-12-31	KES	thousands	consolidated	audited	Ernst & Young LLP	https://www.co-opbank.co.ke/wp-content/uploads/2023/05/CO-OP-BANK-2022-Integrated-Report.pdf	data/reports/coopbank-kenya/coopbank_kenya_2022.pdf	0dd99e856ee823acf2d7b926c2cc7ef6c6f295cc793b5b60e5a1f6eafd7db1c4	18147512	2026-11-29 10:38:22	132	extracted	verified	2026-11-29 11:00:36	2026-11-29 11:07:37	seeded	\N	\N	\N	\N	\N	data_root	application/pdf	\N	\N
8	3	coopbank-kenya-2023	Co-operative Bank of Kenya Integrated Report 2023	2023	2023-01-01	2023-12-31	KES	thousands	consolidated	audited	Ernst & Young LLP	https://www.co-opbank.co.ke/wp-content/uploads/2024/05/CO-OP-BANK-2023-Integrated-Report-1.pdf	data/reports/coopbank-kenya/coopbank_kenya_2023.pdf	9224750a7c3893ca29db5e1d3c8f227f5776530d281c02ef36d4e29e0f01c719	10567401	2026-11-29 10:41:08	266	extracted	verified	2026-11-29 11:00:39	2026-11-29 11:07:37	seeded	\N	\N	\N	\N	\N	data_root	application/pdf	\N	\N
9	3	coopbank-kenya-2024	Co-operative Bank of Kenya Integrated Report 2024	2024	2024-01-01	2024-12-31	KES	thousands	consolidated	audited	Ernst & Young LLP	https://www.co-opbank.co.ke/wp-content/uploads/2025/05/Co-op-2024-IR-07_05_compressed-1.pdf	data/reports/coopbank-kenya/coopbank_kenya_2024.pdf	340873ca0ba8e11ed942e11fe466172fc9fab287a1deddf8ad5b29d95e4fdc2f	11571449	2026-11-29 10:42:42	234	extracted	verified	2026-11-29 11:00:41	2026-11-29 11:07:37	seeded	\N	\N	\N	\N	\N	data_root	application/pdf	\N	\N
\.


--
-- Data for Name: api_tokens; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.api_tokens (id, user_id, name, token_hash, last_used_at, expires_at, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: banks; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.banks (id, slug, name, short_name, country, currency_code, fiscal_year_end_month, fiscal_year_end_day, website_url, notes, created_at, updated_at) FROM stdin;
1	zemen-bank	Zemen Bank S.C.	Zemen Bank	Ethiopia	ETB	6	30	https://zemenbank.com	Ethiopian private commercial bank reporting in ETB for fiscal years ending 30 June.	2026-11-29 11:00:31	2026-11-29 11:00:31
2	coopbank-oromia	Cooperative Bank of Oromia S.C.	Coopbank Oromia	Ethiopia	ETB	6	30	https://coopbankoromia.com.et	Ethiopian private commercial bank reporting in ETB for fiscal years ending 30 June.	2026-11-29 11:00:33	2026-11-29 11:00:33
3	coopbank-kenya	The Co-operative Bank of Kenya Limited	Co-op Bank Kenya	Kenya	KES	12	31	https://www.co-opbank.co.ke	Kenyan commercial banking group reporting in KES for calendar years ending 31 December (integrated reports).	2026-11-29 11:00:36	2026-11-29 11:00:36
\.


--
-- Data for Name: cache; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.cache (key, value, expiration) FROM stdin;
\.


--
-- Data for Name: cache_locks; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.cache_locks (key, owner, expiration) FROM stdin;
\.


--
-- Data for Name: chat_conversations; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.chat_conversations (id, title, bank_filter, year_filter, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: chat_messages; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.chat_messages (id, chat_conversation_id, role, content, intent, citations_json, calculations_json, metadata_json, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: failed_jobs; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.failed_jobs (id, uuid, connection, queue, payload, exception, failed_at) FROM stdin;
\.


--
-- Data for Name: financial_metrics; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.financial_metrics (id, bank_id, annual_report_id, metric_definition_id, period_start, period_end, financial_year_label, value_numeric, currency_code, unit_scale, reporting_basis, value_type, figure_nature, verification_status, verified_at, notes, created_at, updated_at) FROM stdin;
1	1	1	1	2021-07-01	2022-06-30	2021/22	35119781.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
2	1	1	2	2021-07-01	2022-06-30	2021/22	28862907.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
3	1	1	3	2021-07-01	2022-06-30	2021/22	6256874.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
4	1	1	4	2021-07-01	2022-06-30	2021/22	26872333.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
5	1	1	5	2021-07-01	2022-06-30	2021/22	21121625.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
6	1	1	6	2021-07-01	2022-06-30	2021/22	2433361.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
7	1	1	7	2021-07-01	2022-06-30	2021/22	3172847.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	2022/23 comparative reports 3,170,151 after fee expense reclassification.	2026-11-29 11:07:37	2026-11-29 11:07:37
8	1	1	8	2021-07-01	2022-06-30	2021/22	1090152.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	Excludes loan and other asset impairment charges (63,205).	2026-11-29 11:07:37	2026-11-29 11:07:37
9	1	1	9	2021-07-01	2022-06-30	2021/22	2019491.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
10	1	1	10	2021-07-01	2022-06-30	2021/22	1476272.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
11	1	1	11	2021-07-01	2022-06-30	2021/22	4.2000	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_assets) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
12	1	1	12	2021-07-01	2022-06-30	2021/22	23.5900	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_equity) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
13	1	1	13	2021-07-01	2022-06-30	2021/22	78.6000	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((total_loans_and_advances / total_deposits) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
14	1	1	14	2021-07-01	2022-06-30	2021/22	34.3600	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((operating_expenses / operating_income) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
15	1	2	1	2022-07-01	2023-06-30	2022/23	47784520.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
16	1	2	2	2022-07-01	2023-06-30	2022/23	39304473.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
17	1	2	3	2022-07-01	2023-06-30	2022/23	8480047.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
18	1	2	4	2022-07-01	2023-06-30	2022/23	36873291.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
19	1	2	5	2022-07-01	2023-06-30	2022/23	31393240.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
20	1	2	6	2022-07-01	2023-06-30	2022/23	3996963.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
21	1	2	7	2022-07-01	2023-06-30	2022/23	4359900.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
22	1	2	8	2022-07-01	2023-06-30	2022/23	1716897.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	Excludes loan and other asset impairment charges (141,962).	2026-11-29 11:07:37	2026-11-29 11:07:37
23	1	2	9	2022-07-01	2023-06-30	2022/23	2501041.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
24	1	2	10	2022-07-01	2023-06-30	2022/23	1813114.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
25	1	2	11	2022-07-01	2023-06-30	2022/23	3.7900	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_assets) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
26	1	2	12	2022-07-01	2023-06-30	2022/23	21.3800	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_equity) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
27	1	2	13	2022-07-01	2023-06-30	2022/23	85.1400	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((total_loans_and_advances / total_deposits) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
28	1	2	14	2022-07-01	2023-06-30	2022/23	39.3800	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((operating_expenses / operating_income) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
29	1	3	1	2023-07-01	2024-06-30	2023/24	59200783.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
30	1	3	2	2023-07-01	2024-06-30	2023/24	46938839.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
31	1	3	3	2023-07-01	2024-06-30	2023/24	12261943.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
32	1	3	4	2023-07-01	2024-06-30	2023/24	43094736.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
33	1	3	5	2023-07-01	2024-06-30	2023/24	35630149.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
34	1	3	6	2023-07-01	2024-06-30	2023/24	5352881.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
35	1	3	7	2023-07-01	2024-06-30	2023/24	6034306.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
36	1	3	8	2023-07-01	2024-06-30	2023/24	2449924.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	Excludes loan and other asset impairment charges (266,073).	2026-11-29 11:07:37	2026-11-29 11:07:37
37	1	3	9	2023-07-01	2024-06-30	2023/24	3318310.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
38	1	3	10	2023-07-01	2024-06-30	2023/24	2392430.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
39	1	3	11	2023-07-01	2024-06-30	2023/24	4.0400	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_assets) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
40	1	3	12	2023-07-01	2024-06-30	2023/24	19.5100	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_equity) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
41	1	3	13	2023-07-01	2024-06-30	2023/24	82.6800	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((total_loans_and_advances / total_deposits) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
42	1	3	14	2023-07-01	2024-06-30	2023/24	40.6000	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((operating_expenses / operating_income) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
43	2	4	1	2021-07-01	2022-06-30	2021/22	114605803.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
44	2	4	2	2021-07-01	2022-06-30	2021/22	103293782.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
45	2	4	3	2021-07-01	2022-06-30	2021/22	11312021.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
46	2	4	4	2021-07-01	2022-06-30	2021/22	95839068.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	Includes Conventional (79,632,928) + IFB deposits (16,206,140) per 2022/23 comparative.	2026-11-29 11:07:37	2026-11-29 11:07:37
47	2	4	5	2021-07-01	2022-06-30	2021/22	82698934.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	Combines conventional loans and interest-free financing portfolio for year-over-year consistency.	2026-11-29 11:07:37	2026-11-29 11:07:37
48	2	4	6	2021-07-01	2022-06-30	2021/22	8083608.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	Corroborated by 2022/23 comparative column on p. 40.	2026-11-29 11:07:37	2026-11-29 11:07:37
49	2	4	7	2021-07-01	2022-06-30	2021/22	9352497.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
50	2	4	8	2021-07-01	2022-06-30	2021/22	5877620.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	Excludes loan and PPE impairment charges (631,627).	2026-11-29 11:07:37	2026-11-29 11:07:37
51	2	4	9	2021-07-01	2022-06-30	2021/22	2843250.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
52	2	4	10	2021-07-01	2022-06-30	2021/22	2045328.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
53	2	4	11	2021-07-01	2022-06-30	2021/22	1.7800	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_assets) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
54	2	4	12	2021-07-01	2022-06-30	2021/22	18.0800	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_equity) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
55	2	4	13	2021-07-01	2022-06-30	2021/22	86.2900	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((total_loans_and_advances / total_deposits) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
56	2	4	14	2021-07-01	2022-06-30	2021/22	62.8500	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((operating_expenses / operating_income) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
57	2	5	1	2022-07-01	2023-06-30	2022/23	140326367.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
58	2	5	2	2022-07-01	2023-06-30	2022/23	125452418.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
59	2	5	3	2022-07-01	2023-06-30	2022/23	14873949.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
60	2	5	4	2022-07-01	2023-06-30	2022/23	114083590.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	Sum of conventional and IFB customer deposits.	2026-11-29 11:07:37	2026-11-29 11:07:37
61	2	5	5	2022-07-01	2023-06-30	2022/23	99673485.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	Sum of conventional loans and IFB financing.	2026-11-29 11:07:37	2026-11-29 11:07:37
62	2	5	6	2022-07-01	2023-06-30	2022/23	12218961.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
63	2	5	7	2022-07-01	2023-06-30	2022/23	13690261.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
64	2	5	8	2022-07-01	2023-06-30	2022/23	9330305.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	Excludes impairment charges (971,358).	2026-11-29 11:07:37	2026-11-29 11:07:37
65	2	5	9	2022-07-01	2023-06-30	2022/23	3388598.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
66	2	5	10	2022-07-01	2023-06-30	2022/23	2604169.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
67	2	5	11	2022-07-01	2023-06-30	2022/23	1.8600	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_assets) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
68	2	5	12	2022-07-01	2023-06-30	2022/23	17.5100	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_equity) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
69	2	5	13	2022-07-01	2023-06-30	2022/23	87.3700	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((total_loans_and_advances / total_deposits) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
70	2	5	14	2022-07-01	2023-06-30	2022/23	68.1500	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((operating_expenses / operating_income) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
71	2	6	1	2023-07-01	2024-06-30	2023/24	139698907.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
72	2	6	2	2023-07-01	2024-06-30	2023/24	123754774.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
73	2	6	3	2023-07-01	2024-06-30	2023/24	15944133.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
74	2	6	4	2023-07-01	2024-06-30	2023/24	115650387.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	Sum of conventional and IFB customer deposits.	2026-11-29 11:07:37	2026-11-29 11:07:37
75	2	6	5	2023-07-01	2024-06-30	2023/24	95997540.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	Sum of conventional loans and IFB financing.	2026-11-29 11:07:37	2026-11-29 11:07:37
76	2	6	6	2023-07-01	2024-06-30	2023/24	14063006.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
77	2	6	7	2023-07-01	2024-06-30	2023/24	13290979.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
78	2	6	8	2023-07-01	2024-06-30	2023/24	10193662.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	Excludes impairment charges (582,834).	2026-11-29 11:07:37	2026-11-29 11:07:37
79	2	6	9	2023-07-01	2024-06-30	2023/24	2514483.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
80	2	6	10	2023-07-01	2024-06-30	2023/24	1615452.0000	ETB	thousands	bank_only	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
81	2	6	11	2023-07-01	2024-06-30	2023/24	1.1600	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_assets) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
82	2	6	12	2023-07-01	2024-06-30	2023/24	10.1300	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_equity) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
83	2	6	13	2023-07-01	2024-06-30	2023/24	83.0100	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((total_loans_and_advances / total_deposits) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
84	2	6	14	2023-07-01	2024-06-30	2023/24	76.7000	ETB	percentage	bank_only	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((operating_expenses / operating_income) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
85	3	7	1	2022-01-01	2022-12-31	2022	607197719.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
86	3	7	2	2022-01-01	2022-12-31	2022	499638524.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
87	3	7	3	2022-01-01	2022-12-31	2022	107559195.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
88	3	7	4	2022-01-01	2022-12-31	2022	423802668.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
89	3	7	5	2022-01-01	2022-12-31	2022	339390039.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
90	3	7	6	2022-01-01	2022-12-31	2022	61746123.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
91	3	7	7	2022-01-01	2022-12-31	2022	71254875.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
92	3	7	8	2022-01-01	2022-12-31	2022	42243794.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	Reported Group OPERATING EXPENSES includes credit loss expense (8,986,581).	2026-11-29 11:07:37	2026-11-29 11:07:37
93	3	7	9	2022-01-01	2022-12-31	2022	29427222.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
94	3	7	10	2022-01-01	2022-12-31	2022	22038167.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
95	3	7	11	2022-01-01	2022-12-31	2022	3.6300	KES	percentage	consolidated	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_assets) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
96	3	7	12	2022-01-01	2022-12-31	2022	20.4900	KES	percentage	consolidated	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_equity) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
97	3	7	13	2022-01-01	2022-12-31	2022	80.0800	KES	percentage	consolidated	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((total_loans_and_advances / total_deposits) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
98	3	7	14	2022-01-01	2022-12-31	2022	59.2900	KES	percentage	consolidated	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((operating_expenses / operating_income) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
99	3	8	1	2023-01-01	2023-12-31	2023	672527388.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
100	3	8	2	2023-01-01	2023-12-31	2023	559217798.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
101	3	8	3	2023-01-01	2023-12-31	2023	113309590.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
102	3	8	4	2023-01-01	2023-12-31	2023	451642048.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
103	3	8	5	2023-01-01	2023-12-31	2023	374227421.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
104	3	8	6	2023-01-01	2023-12-31	2023	69066068.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
105	3	8	7	2023-01-01	2023-12-31	2023	71682910.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
106	3	8	8	2023-01-01	2023-12-31	2023	39664787.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	Reported Group OPERATING EXPENSES includes net credit loss expense (5,432,683).	2026-11-29 11:07:37	2026-11-29 11:07:37
107	3	8	9	2023-01-01	2023-12-31	2023	32363848.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
108	3	8	10	2023-01-01	2023-12-31	2023	23188365.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
109	3	8	11	2023-01-01	2023-12-31	2023	3.4500	KES	percentage	consolidated	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_assets) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
110	3	8	12	2023-01-01	2023-12-31	2023	20.4600	KES	percentage	consolidated	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_equity) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
111	3	8	13	2023-01-01	2023-12-31	2023	82.8600	KES	percentage	consolidated	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((total_loans_and_advances / total_deposits) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
112	3	8	14	2023-01-01	2023-12-31	2023	55.3300	KES	percentage	consolidated	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((operating_expenses / operating_income) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
113	3	9	1	2024-01-01	2024-12-31	2024	743190140.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
114	3	9	2	2024-01-01	2024-12-31	2024	597938444.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
115	3	9	3	2024-01-01	2024-12-31	2024	145251696.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
116	3	9	4	2024-01-01	2024-12-31	2024	506112147.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
117	3	9	5	2024-01-01	2024-12-31	2024	373732927.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
118	3	9	6	2024-01-01	2024-12-31	2024	86249958.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
119	3	9	7	2024-01-01	2024-12-31	2024	80775594.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
120	3	9	8	2024-01-01	2024-12-31	2024	46817647.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	Reported Group OPERATING EXPENSES includes net credit loss expense (8,139,821).	2026-11-29 11:07:37	2026-11-29 11:07:37
121	3	9	9	2024-01-01	2024-12-31	2024	34780319.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
122	3	9	10	2024-01-01	2024-12-31	2024	25456345.0000	KES	thousands	consolidated	reported	current	verified	2026-11-29 11:07:37	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
123	3	9	11	2024-01-01	2024-12-31	2024	3.4300	KES	percentage	consolidated	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_assets) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
124	3	9	12	2024-01-01	2024-12-31	2024	17.5300	KES	percentage	consolidated	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((net_profit / total_equity) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
125	3	9	13	2024-01-01	2024-12-31	2024	73.8400	KES	percentage	consolidated	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((total_loans_and_advances / total_deposits) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
126	3	9	14	2024-01-01	2024-12-31	2024	57.9600	KES	percentage	consolidated	derived	current	verified	2026-11-29 11:07:37	Computed deterministically from verified reported figures ((operating_expenses / operating_income) * 100).	2026-11-29 11:07:37	2026-11-29 11:07:37
\.


--
-- Data for Name: ingestion_jobs; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.ingestion_jobs (id, annual_report_id, job_type, status, attempts, progress_percent, error_message, started_at, completed_at, metadata_json, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: job_batches; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.job_batches (id, name, total_jobs, pending_jobs, failed_jobs, failed_job_ids, options, cancelled_at, created_at, finished_at) FROM stdin;
\.


--
-- Data for Name: jobs; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.jobs (id, queue, payload, attempts, reserved_at, available_at, created_at) FROM stdin;
\.


--
-- Data for Name: metric_definitions; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.metric_definitions (id, code, name, category, unit_type, formula_description, definition_notes, is_derived, higher_is_better, display_order, created_at, updated_at) FROM stdin;
1	total_assets	Total Assets	balance_sheet	currency	Reported total assets from Statement of Financial Position.	Authoritative year-end balance sheet total assets in reporting currency and unit scale.	f	t	1	2026-11-29 11:00:30	2026-11-29 11:00:30
2	total_liabilities	Total Liabilities	balance_sheet	currency	Reported total liabilities from Statement of Financial Position.	Total obligations owed to depositors, creditors, and other counterparties.	f	\N	2	2026-11-29 11:00:30	2026-11-29 11:00:30
3	total_equity	Total Equity	balance_sheet	currency	Reported total shareholders’ equity from Statement of Financial Position.	Net residual interest in assets after deducting total liabilities.	f	t	3	2026-11-29 11:00:30	2026-11-29 11:00:30
4	total_deposits	Customer Deposits	balance_sheet	currency	Reported deposits from customers (or total deposits where disaggregated).	Primary funding base from customer deposit accounts; excludes interbank deposits unless stated.	f	t	4	2026-11-29 11:00:30	2026-11-29 11:00:30
5	loans_and_advances	Loans and Advances to Customers	balance_sheet	currency	Reported net loans and advances to customers.	Net carrying amount after impairment allowance as reported on the Statement of Financial Position.	f	t	5	2026-11-29 11:00:30	2026-11-29 11:00:30
6	interest_income	Interest Income	income_statement	currency	Reported gross interest income (or interest and similar income).	Interest earned on loans, advances, treasury bills, and placements prior to interest expense.	f	t	6	2026-11-29 11:00:30	2026-11-29 11:00:30
7	operating_income	Total Operating Income	income_statement	currency	Reported total operating income per each bank’s IFRS statement of profit or loss.	Net interest income plus non-interest fee, commission, and FX income as defined in each report.	f	t	7	2026-11-29 11:00:30	2026-11-29 11:00:30
8	operating_expenses	Total Operating Expenses	income_statement	currency	Sum of personnel, depreciation/amortization, and other operating expenses.	Total non-interest operating expenses excluding income tax expense; see per-metric notes on impairment treatment.	f	f	8	2026-11-29 11:00:30	2026-11-29 11:00:30
9	profit_before_tax	Profit Before Tax	income_statement	currency	Reported profit before income tax.	Pre-tax earnings from continuing operations.	f	t	9	2026-11-29 11:00:30	2026-11-29 11:00:30
10	net_profit	Profit After Tax (Net Profit)	income_statement	currency	Reported profit for the year after income tax.	Bottom-line net profit attributable to the reporting entity.	f	t	10	2026-11-29 11:00:30	2026-11-29 11:00:30
11	roa_pct	Return on Assets (ROA)	ratio	percentage	(Net Profit / Total Assets) * 100 (or report-stated ROA where explicitly disclosed).	Measures profitability relative to asset base. Derived using year-end assets unless report publishes average-asset ROA.	t	t	11	2026-11-29 11:00:30	2026-11-29 11:00:30
12	roe_pct	Return on Equity (ROE)	ratio	percentage	(Net Profit / Total Equity) * 100 (or report-stated ROE where explicitly disclosed).	Measures return generated on shareholders’ equity.	t	t	12	2026-11-29 11:00:30	2026-11-29 11:00:30
13	loan_to_deposit_ratio_pct	Loan-to-Deposit Ratio (LDR)	ratio	percentage	(Loans and Advances to Customers / Customer Deposits) * 100.	Indicates balance sheet liquidity and lending deployment against deposit funding.	t	\N	13	2026-11-29 11:00:30	2026-11-29 11:00:30
14	cost_to_income_ratio_pct	Cost-to-Income Ratio (CIR)	ratio	percentage	(Total Operating Expenses / Total Operating Income) * 100.	Operational efficiency ratio; lower values indicate tighter cost control relative to operating income.	t	f	14	2026-11-29 11:00:30	2026-11-29 11:00:30
\.


--
-- Data for Name: metric_evidence; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.metric_evidence (id, financial_metric_id, annual_report_id, page_number, table_name, original_label, raw_value_text, extraction_method, notes, created_at, updated_at) FROM stdin;
1	1	1	38	Statement of Financial Position	Total assets	35,119,781	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
2	2	1	38	Statement of Financial Position	Total liabilities	28,862,907	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
3	3	1	38	Statement of Financial Position	Total equity	6,256,874	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
4	4	1	38	Statement of Financial Position	Deposits from customers	26,872,333	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
5	5	1	38	Statement of Financial Position	Loans and advances to customers	21,121,625	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
6	6	1	37	Statement of Profit or Loss	Interest income	2,433,361	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
7	7	1	37	Statement of Profit or Loss	Total operating income	3,172,847	verified_source	2022/23 comparative reports 3,170,151 after fee expense reclassification.	2026-11-29 11:07:37	2026-11-29 11:07:37
8	8	1	37	Statement of Profit or Loss	Personnel + Amortisation + Depreciation + Other operating expenses	649,461 + 24,713 + 44,685 + 371,293	verified_source	Excludes loan and other asset impairment charges (63,205).	2026-11-29 11:07:37	2026-11-29 11:07:37
9	9	1	37	Statement of Profit or Loss	Profit before tax	2,019,491	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
10	10	1	37	Statement of Profit or Loss	Profit after tax	1,476,272	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
11	11	1	37	Deterministic Derived Ratio	Year-end ROA = Net Profit / Total Assets	Derived: (1,476,272 / 35,119,781) * 100 = 4.2%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
12	12	1	37	Deterministic Derived Ratio	Year-end ROE = Net Profit / Total Equity	Derived: (1,476,272 / 6,256,874) * 100 = 23.59%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
13	13	1	38	Deterministic Derived Ratio	LDR = Loans & Advances / Customer Deposits	Derived: (21,121,625 / 26,872,333) * 100 = 78.6%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
14	14	1	37	Deterministic Derived Ratio	CIR = Operating Expenses / Total Operating Income	Derived: (649,461 + 24,713 + 44,685 + 371,293 / 3,172,847) * 100 = 34.36%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
15	15	2	39	Statement of Financial Position	Total assets	47,784,520	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
16	16	2	39	Statement of Financial Position	Total liabilities	39,304,473	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
17	17	2	39	Statement of Financial Position	Total equity	8,480,047	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
18	18	2	39	Statement of Financial Position	Deposits from customers	36,873,291	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
19	19	2	39	Statement of Financial Position	Loans and advances to customers	31,393,240	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
20	20	2	38	Statement of Profit or Loss	Interest income	3,996,963	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
21	21	2	38	Statement of Profit or Loss	Total operating income	4,359,900	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
22	22	2	38	Statement of Profit or Loss	Personnel + Amortisation + Depreciation + Other operating expenses	954,293 + 32,224 + 81,119 + 649,261	verified_source	Excludes loan and other asset impairment charges (141,962).	2026-11-29 11:07:37	2026-11-29 11:07:37
23	23	2	38	Statement of Profit or Loss	Profit before taxation	2,501,041	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
24	24	2	38	Statement of Profit or Loss	Profit after taxation	1,813,114	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
25	25	2	38	Deterministic Derived Ratio	Year-end ROA = Net Profit / Total Assets	Derived: (1,813,114 / 47,784,520) * 100 = 3.79%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
26	26	2	38	Deterministic Derived Ratio	Year-end ROE = Net Profit / Total Equity	Derived: (1,813,114 / 8,480,047) * 100 = 21.38%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
27	27	2	39	Deterministic Derived Ratio	LDR = Loans & Advances / Customer Deposits	Derived: (31,393,240 / 36,873,291) * 100 = 85.14%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
28	28	2	38	Deterministic Derived Ratio	CIR = Operating Expenses / Total Operating Income	Derived: (954,293 + 32,224 + 81,119 + 649,261 / 4,359,900) * 100 = 39.38%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
29	29	3	22	Statement of Financial Position	Total assets	59,200,783	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
30	30	3	22	Statement of Financial Position	Total liabilities	46,938,839	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
31	31	3	22	Statement of Financial Position	Total equity	12,261,943	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
32	32	3	22	Statement of Financial Position	Deposits from customers (Net)	43,094,736	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
33	33	3	22	Statement of Financial Position	Loans and advances to customers (net)	35,630,149	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
34	34	3	21	Statement of Profit or Loss	Interest income	5,352,881	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
35	35	3	21	Statement of Profit or Loss	Total operating income	6,034,306	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
36	36	3	21	Statement of Profit or Loss	Personnel + Amortisation + Depreciation + Other operating expenses	1,424,457 + 40,631 + 146,679 + 838,157	verified_source	Excludes loan and other asset impairment charges (266,073).	2026-11-29 11:07:37	2026-11-29 11:07:37
37	37	3	21	Statement of Profit or Loss	Profit before taxation	3,318,310	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
38	38	3	21	Statement of Profit or Loss	Profit after income tax expense	2,392,430	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
39	39	3	21	Deterministic Derived Ratio	Year-end ROA = Net Profit / Total Assets	Derived: (2,392,430 / 59,200,783) * 100 = 4.04%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
77	77	6	39	Statement of Profit or Loss	Total operating income	13,290,979	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
40	40	3	21	Deterministic Derived Ratio	Year-end ROE = Net Profit / Total Equity	Derived: (2,392,430 / 12,261,943) * 100 = 19.51%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
41	41	3	22	Deterministic Derived Ratio	LDR = Loans & Advances / Customer Deposits	Derived: (35,630,149 / 43,094,736) * 100 = 82.68%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
42	42	3	21	Deterministic Derived Ratio	CIR = Operating Expenses / Total Operating Income	Derived: (1,424,457 + 40,631 + 146,679 + 838,157 / 6,034,306) * 100 = 40.6%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
43	43	4	39	Statement of Financial Position	Total assets	114,605,803	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
44	44	4	39	Statement of Financial Position	Total liabilities	103,293,782	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
45	45	4	39	Statement of Financial Position	Total equity	11,312,021	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
46	46	4	39	Statement of Financial Position	Deposits from customers	95,839,068	verified_source	Includes Conventional (79,632,928) + IFB deposits (16,206,140) per 2022/23 comparative.	2026-11-29 11:07:37	2026-11-29 11:07:37
47	47	4	39	Statement of Financial Position	Loans and advances to customers + Interest free Financing	69,336,114 + 13,362,820	verified_source	Combines conventional loans and interest-free financing portfolio for year-over-year consistency.	2026-11-29 11:07:37	2026-11-29 11:07:37
48	48	4	38	Statement of Profit or Loss	Interest income	8,083,608	verified_source	Corroborated by 2022/23 comparative column on p. 40.	2026-11-29 11:07:37	2026-11-29 11:07:37
49	49	4	38	Statement of Profit or Loss	Total operating income	9,352,497	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
50	50	4	38	Statement of Profit or Loss	Total Other Operating Expense	(5,877,620)	verified_source	Excludes loan and PPE impairment charges (631,627).	2026-11-29 11:07:37	2026-11-29 11:07:37
51	51	4	38	Statement of Profit or Loss	Profit before tax	2,843,250	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
52	52	4	38	Statement of Profit or Loss	Profit for the year	2,045,328	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
53	53	4	38	Deterministic Derived Ratio	Year-end ROA = Net Profit / Total Assets	Derived: (2,045,328 / 114,605,803) * 100 = 1.78%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
54	54	4	38	Deterministic Derived Ratio	Year-end ROE = Net Profit / Total Equity	Derived: (2,045,328 / 11,312,021) * 100 = 18.08%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
55	55	4	39	Deterministic Derived Ratio	LDR = Loans & Advances / Customer Deposits	Derived: (69,336,114 + 13,362,820 / 95,839,068) * 100 = 86.29%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
56	56	4	38	Deterministic Derived Ratio	CIR = Operating Expenses / Total Operating Income	Derived: ((5,877,620) / 9,352,497) * 100 = 62.85%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
57	57	5	41	Statement of Financial Position	Total assets	140,326,367	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
58	58	5	41	Statement of Financial Position	Total liabilities	125,452,418	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
59	59	5	41	Statement of Financial Position	Total equity	14,873,949	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
60	60	5	41	Statement of Financial Position	Deposits from customers (Conv) + Interest free banking deposit	94,666,598 + 19,416,992	verified_source	Sum of conventional and IFB customer deposits.	2026-11-29 11:07:37	2026-11-29 11:07:37
61	61	5	41	Statement of Financial Position	Loans and advances to customers + Interest free Financing	83,484,631 + 16,188,854	verified_source	Sum of conventional loans and IFB financing.	2026-11-29 11:07:37	2026-11-29 11:07:37
62	62	5	40	Statement of Profit or Loss	Interest income	12,218,961	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
63	63	5	40	Statement of Profit or Loss	Total operating income	13,690,261	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
64	64	5	40	Statement of Profit or Loss	Total Operating Expense	(9,330,305)	verified_source	Excludes impairment charges (971,358).	2026-11-29 11:07:37	2026-11-29 11:07:37
65	65	5	40	Statement of Profit or Loss	Profit before tax	3,388,598	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
66	66	5	40	Statement of Profit or Loss	Profit for the year	2,604,169	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
67	67	5	40	Deterministic Derived Ratio	Year-end ROA = Net Profit / Total Assets	Derived: (2,604,169 / 140,326,367) * 100 = 1.86%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
68	68	5	40	Deterministic Derived Ratio	Year-end ROE = Net Profit / Total Equity	Derived: (2,604,169 / 14,873,949) * 100 = 17.51%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
69	69	5	41	Deterministic Derived Ratio	LDR = Loans & Advances / Customer Deposits	Derived: (83,484,631 + 16,188,854 / 94,666,598 + 19,416,992) * 100 = 87.37%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
70	70	5	40	Deterministic Derived Ratio	CIR = Operating Expenses / Total Operating Income	Derived: ((9,330,305) / 13,690,261) * 100 = 68.15%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
71	71	6	40	Statement of Financial Position	Total assets	139,698,907	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
72	72	6	40	Statement of Financial Position	Total liabilities	123,754,774	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
73	73	6	40	Statement of Financial Position	Total equity	15,944,133	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
74	74	6	40	Statement of Financial Position	Deposits from customers (Conv) + Interest free banking deposit	96,969,646 + 18,680,741	verified_source	Sum of conventional and IFB customer deposits.	2026-11-29 11:07:37	2026-11-29 11:07:37
75	75	6	40	Statement of Financial Position	Loans and advances to customers + Interest free Financing	81,942,607 + 14,054,933	verified_source	Sum of conventional loans and IFB financing.	2026-11-29 11:07:37	2026-11-29 11:07:37
76	76	6	39	Statement of Profit or Loss	Interest income	14,063,006	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
78	78	6	39	Statement of Profit or Loss	Total Operating Expense	(10,193,662)	verified_source	Excludes impairment charges (582,834).	2026-11-29 11:07:37	2026-11-29 11:07:37
79	79	6	39	Statement of Profit or Loss	Profit before tax	2,514,483	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
80	80	6	39	Statement of Profit or Loss	Profit for the year	1,615,452	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
81	81	6	39	Deterministic Derived Ratio	Year-end ROA = Net Profit / Total Assets	Derived: (1,615,452 / 139,698,907) * 100 = 1.16%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
82	82	6	39	Deterministic Derived Ratio	Year-end ROE = Net Profit / Total Equity	Derived: (1,615,452 / 15,944,133) * 100 = 10.13%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
83	83	6	40	Deterministic Derived Ratio	LDR = Loans & Advances / Customer Deposits	Derived: (81,942,607 + 14,054,933 / 96,969,646 + 18,680,741) * 100 = 83.01%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
84	84	6	39	Deterministic Derived Ratio	CIR = Operating Expenses / Total Operating Income	Derived: ((10,193,662) / 13,290,979) * 100 = 76.7%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
85	85	7	75	Consolidated Statement of Financial Position	TOTAL ASSETS	607,197,719	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
86	86	7	75	Consolidated Statement of Financial Position	TOTAL LIABILITIES	499,638,524	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
87	87	7	75	Consolidated Statement of Financial Position	TOTAL EQUITY	107,559,195	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
88	88	7	75	Consolidated Statement of Financial Position	Customer deposits	423,802,668	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
89	89	7	75	Consolidated Statement of Financial Position	Loans and advances to customers	339,390,039	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
90	90	7	75	Consolidated Statement of Profit or Loss	Interest and similar income (effective interest method)	61,746,123	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
91	91	7	75	Consolidated Statement of Profit or Loss	OPERATING INCOME	71,254,875	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
92	92	7	75	Consolidated Statement of Profit or Loss	OPERATING EXPENSES	(42,243,794)	verified_source	Reported Group OPERATING EXPENSES includes credit loss expense (8,986,581).	2026-11-29 11:07:37	2026-11-29 11:07:37
93	93	7	75	Consolidated Statement of Profit or Loss	PROFIT BEFORE TAX	29,427,222	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
94	94	7	75	Consolidated Statement of Profit or Loss	PROFIT FOR THE YEAR	22,038,167	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
95	95	7	75	Deterministic Derived Ratio	Year-end ROA = Net Profit / Total Assets	Derived: (22,038,167 / 607,197,719) * 100 = 3.63%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
96	96	7	75	Deterministic Derived Ratio	Year-end ROE = Net Profit / Total Equity	Derived: (22,038,167 / 107,559,195) * 100 = 20.49%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
97	97	7	75	Deterministic Derived Ratio	LDR = Loans & Advances / Customer Deposits	Derived: (339,390,039 / 423,802,668) * 100 = 80.08%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
98	98	7	75	Deterministic Derived Ratio	CIR = Operating Expenses / Total Operating Income	Derived: ((42,243,794) / 71,254,875) * 100 = 59.29%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
99	99	8	149	Consolidated Statement of Financial Position	TOTAL ASSETS	672,527,388	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
100	100	8	149	Consolidated Statement of Financial Position	TOTAL LIABILITIES	559,217,798	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
101	101	8	149	Consolidated Statement of Financial Position	TOTAL EQUITY	113,309,590	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
102	102	8	149	Consolidated Statement of Financial Position	Customer deposits	451,642,048	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
103	103	8	149	Consolidated Statement of Financial Position	Loans and advances to customers	374,227,421	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
104	104	8	150	Consolidated Statement of Profit or Loss	Interest and similar income (effective interest method)	69,066,068	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
105	105	8	150	Consolidated Statement of Profit or Loss	OPERATING INCOME	71,682,910	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
106	106	8	150	Consolidated Statement of Profit or Loss	OPERATING EXPENSES	(39,664,787)	verified_source	Reported Group OPERATING EXPENSES includes net credit loss expense (5,432,683).	2026-11-29 11:07:37	2026-11-29 11:07:37
107	107	8	150	Consolidated Statement of Profit or Loss	PROFIT BEFORE TAX	32,363,848	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
108	108	8	150	Consolidated Statement of Profit or Loss	PROFIT FOR THE YEAR	23,188,365	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
109	109	8	150	Deterministic Derived Ratio	Year-end ROA = Net Profit / Total Assets	Derived: (23,188,365 / 672,527,388) * 100 = 3.45%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
110	110	8	150	Deterministic Derived Ratio	Year-end ROE = Net Profit / Total Equity	Derived: (23,188,365 / 113,309,590) * 100 = 20.46%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
111	111	8	149	Deterministic Derived Ratio	LDR = Loans & Advances / Customer Deposits	Derived: (374,227,421 / 451,642,048) * 100 = 82.86%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
112	112	8	150	Deterministic Derived Ratio	CIR = Operating Expenses / Total Operating Income	Derived: ((39,664,787) / 71,682,910) * 100 = 55.33%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
113	113	9	108	Consolidated Statement of Financial Position	TOTAL ASSETS	743,190,140	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
114	114	9	108	Consolidated Statement of Financial Position	TOTAL LIABILITIES	597,938,444	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
115	115	9	108	Consolidated Statement of Financial Position	TOTAL EQUITY	145,251,696	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
116	116	9	108	Consolidated Statement of Financial Position	Customer deposits	506,112,147	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
117	117	9	108	Consolidated Statement of Financial Position	Loans and advances to customers	373,732,927	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
118	118	9	109	Consolidated Statement of Profit or Loss	Interest and similar income (effective interest method)	86,249,958	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
119	119	9	109	Consolidated Statement of Profit or Loss	OPERATING INCOME	80,775,594	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
120	120	9	109	Consolidated Statement of Profit or Loss	OPERATING EXPENSES	(46,817,647)	verified_source	Reported Group OPERATING EXPENSES includes net credit loss expense (8,139,821).	2026-11-29 11:07:37	2026-11-29 11:07:37
121	121	9	109	Consolidated Statement of Profit or Loss	PROFIT BEFORE TAX	34,780,319	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
122	122	9	109	Consolidated Statement of Profit or Loss	PROFIT FOR THE YEAR	25,456,345	verified_source	\N	2026-11-29 11:07:37	2026-11-29 11:07:37
123	123	9	109	Deterministic Derived Ratio	Year-end ROA = Net Profit / Total Assets	Derived: (25,456,345 / 743,190,140) * 100 = 3.43%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
124	124	9	109	Deterministic Derived Ratio	Year-end ROE = Net Profit / Total Equity	Derived: (25,456,345 / 145,251,696) * 100 = 17.53%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
125	125	9	108	Deterministic Derived Ratio	LDR = Loans & Advances / Customer Deposits	Derived: (373,732,927 / 506,112,147) * 100 = 73.84%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
126	126	9	109	Deterministic Derived Ratio	CIR = Operating Expenses / Total Operating Income	Derived: ((46,817,647) / 80,775,594) * 100 = 57.96%	deterministic_formula	Derived in FinancialCalculatorService from verified statement figures.	2026-11-29 11:07:37	2026-11-29 11:07:37
\.


--
-- Data for Name: migrations; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.migrations (id, migration, batch) FROM stdin;
1	0001_01_01_000000_create_users_table	1
2	0001_01_01_000001_create_cache_table	1
3	0001_01_01_000002_create_jobs_table	1
4	2026_11_29_100001_create_banks_table	2
5	2026_11_29_100002_create_annual_reports_table	2
6	2026_11_29_100003_create_report_pages_table	2
7	2026_11_29_100004_create_metric_definitions_table	2
8	2026_11_29_100005_create_financial_metrics_table	2
9	2026_11_29_100006_create_metric_evidence_table	2
10	2026_11_29_100007_create_document_chunks_table	2
11	2026_11_29_100008_create_chat_conversations_table	2
12	2026_11_29_100009_create_chat_messages_table	2
13	2026_11_29_100010_create_ingestion_jobs_table	2
14	2026_11_29_200001_add_roles_and_api_tokens_table	3
15	2026_11_29_200002_add_provenance_to_annual_reports_table	3
16	2026_11_29_200003_make_financial_metrics_period_nullable	3
\.


--
-- Data for Name: password_reset_tokens; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.password_reset_tokens (email, token, created_at) FROM stdin;
\.


--
-- Data for Name: sessions; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.sessions (id, user_id, ip_address, user_agent, payload, last_activity) FROM stdin;
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: banklens
--

COPY public.users (id, name, email, email_verified_at, password, remember_token, created_at, updated_at, role) FROM stdin;
1	BankLens Reviewer	reviewer@banklens.local	\N	$2y$12$z5B/EGBrTugCblMXASDJo.7/shipSygq4syhOXV9/FuTpCdrzq/YS	\N	2026-11-29 11:58:17	2026-11-29 11:58:17	admin
2	BankLens Analyst	analyst@banklens.local	\N	$2y$12$Kh/QRG07fRIsdZMii.mCIuyidt81hWHAIu.Uhc6UA9RrqZqorsUG2	\N	2026-11-29 11:58:17	2026-11-29 11:58:17	uploader
3	BankLens Viewer	viewer@banklens.local	\N	$2y$12$NhiE3IUGEo/lYvocPie4m.9vK8CdomK4q4irNVZTIx0emQZfSZuiK	\N	2026-11-29 11:58:17	2026-11-29 11:58:17	viewer
\.


--
-- Name: annual_reports_id_seq; Type: SEQUENCE SET; Schema: public; Owner: banklens
--

SELECT pg_catalog.setval('public.annual_reports_id_seq', 10, true);


--
-- Name: api_tokens_id_seq; Type: SEQUENCE SET; Schema: public; Owner: banklens
--

SELECT pg_catalog.setval('public.api_tokens_id_seq', 2, true);


--
-- Name: banks_id_seq; Type: SEQUENCE SET; Schema: public; Owner: banklens
--

SELECT pg_catalog.setval('public.banks_id_seq', 3, true);


--
-- Name: chat_conversations_id_seq; Type: SEQUENCE SET; Schema: public; Owner: banklens
--

SELECT pg_catalog.setval('public.chat_conversations_id_seq', 5, true);


--
-- Name: chat_messages_id_seq; Type: SEQUENCE SET; Schema: public; Owner: banklens
--

SELECT pg_catalog.setval('public.chat_messages_id_seq', 10, true);


--
-- Name: document_chunks_id_seq; Type: SEQUENCE SET; Schema: public; Owner: banklens
--

SELECT pg_catalog.setval('public.document_chunks_id_seq', 7243, true);


--
-- Name: failed_jobs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: banklens
--

SELECT pg_catalog.setval('public.failed_jobs_id_seq', 1, false);


--
-- Name: financial_metrics_id_seq; Type: SEQUENCE SET; Schema: public; Owner: banklens
--

SELECT pg_catalog.setval('public.financial_metrics_id_seq', 128, true);


--
-- Name: ingestion_jobs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: banklens
--

SELECT pg_catalog.setval('public.ingestion_jobs_id_seq', 1, true);


--
-- Name: jobs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: banklens
--

SELECT pg_catalog.setval('public.jobs_id_seq', 1, false);


--
-- Name: metric_definitions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: banklens
--

SELECT pg_catalog.setval('public.metric_definitions_id_seq', 14, true);


--
-- Name: metric_evidence_id_seq; Type: SEQUENCE SET; Schema: public; Owner: banklens
--

SELECT pg_catalog.setval('public.metric_evidence_id_seq', 128, true);


--
-- Name: migrations_id_seq; Type: SEQUENCE SET; Schema: public; Owner: banklens
--

SELECT pg_catalog.setval('public.migrations_id_seq', 16, true);


--
-- Name: report_pages_id_seq; Type: SEQUENCE SET; Schema: public; Owner: banklens
--

SELECT pg_catalog.setval('public.report_pages_id_seq', 1333, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: banklens
--

SELECT pg_catalog.setval('public.users_id_seq', 3, true);


--
-- Name: annual_reports annual_reports_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.annual_reports
    ADD CONSTRAINT annual_reports_pkey PRIMARY KEY (id);


--
-- Name: annual_reports annual_reports_report_key_unique; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.annual_reports
    ADD CONSTRAINT annual_reports_report_key_unique UNIQUE (report_key);


--
-- Name: api_tokens api_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.api_tokens
    ADD CONSTRAINT api_tokens_pkey PRIMARY KEY (id);


--
-- Name: api_tokens api_tokens_token_hash_unique; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.api_tokens
    ADD CONSTRAINT api_tokens_token_hash_unique UNIQUE (token_hash);


--
-- Name: banks banks_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.banks
    ADD CONSTRAINT banks_pkey PRIMARY KEY (id);


--
-- Name: banks banks_slug_unique; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.banks
    ADD CONSTRAINT banks_slug_unique UNIQUE (slug);


--
-- Name: cache_locks cache_locks_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.cache_locks
    ADD CONSTRAINT cache_locks_pkey PRIMARY KEY (key);


--
-- Name: cache cache_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.cache
    ADD CONSTRAINT cache_pkey PRIMARY KEY (key);


--
-- Name: chat_conversations chat_conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.chat_conversations
    ADD CONSTRAINT chat_conversations_pkey PRIMARY KEY (id);


--
-- Name: chat_messages chat_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_pkey PRIMARY KEY (id);


--
-- Name: document_chunks dc_report_page_chunk_unique; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.document_chunks
    ADD CONSTRAINT dc_report_page_chunk_unique UNIQUE (annual_report_id, page_number, chunk_index);


--
-- Name: document_chunks document_chunks_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.document_chunks
    ADD CONSTRAINT document_chunks_pkey PRIMARY KEY (id);


--
-- Name: failed_jobs failed_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.failed_jobs
    ADD CONSTRAINT failed_jobs_pkey PRIMARY KEY (id);


--
-- Name: failed_jobs failed_jobs_uuid_unique; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.failed_jobs
    ADD CONSTRAINT failed_jobs_uuid_unique UNIQUE (uuid);


--
-- Name: financial_metrics financial_metrics_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.financial_metrics
    ADD CONSTRAINT financial_metrics_pkey PRIMARY KEY (id);


--
-- Name: financial_metrics fm_report_metric_nature_basis_unique; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.financial_metrics
    ADD CONSTRAINT fm_report_metric_nature_basis_unique UNIQUE (annual_report_id, metric_definition_id, figure_nature, reporting_basis);


--
-- Name: ingestion_jobs ingestion_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.ingestion_jobs
    ADD CONSTRAINT ingestion_jobs_pkey PRIMARY KEY (id);


--
-- Name: job_batches job_batches_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.job_batches
    ADD CONSTRAINT job_batches_pkey PRIMARY KEY (id);


--
-- Name: jobs jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.jobs
    ADD CONSTRAINT jobs_pkey PRIMARY KEY (id);


--
-- Name: metric_definitions metric_definitions_code_unique; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.metric_definitions
    ADD CONSTRAINT metric_definitions_code_unique UNIQUE (code);


--
-- Name: metric_definitions metric_definitions_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.metric_definitions
    ADD CONSTRAINT metric_definitions_pkey PRIMARY KEY (id);


--
-- Name: metric_evidence metric_evidence_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.metric_evidence
    ADD CONSTRAINT metric_evidence_pkey PRIMARY KEY (id);


--
-- Name: migrations migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.migrations
    ADD CONSTRAINT migrations_pkey PRIMARY KEY (id);


--
-- Name: password_reset_tokens password_reset_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (email);


--
-- Name: report_pages report_pages_annual_report_id_page_number_unique; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.report_pages
    ADD CONSTRAINT report_pages_annual_report_id_page_number_unique UNIQUE (annual_report_id, page_number);


--
-- Name: report_pages report_pages_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.report_pages
    ADD CONSTRAINT report_pages_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);


--
-- Name: users users_email_unique; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_unique UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: annual_reports_sha256_index; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX annual_reports_sha256_index ON public.annual_reports USING btree (sha256);


--
-- Name: annual_reports_source_type_index; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX annual_reports_source_type_index ON public.annual_reports USING btree (source_type);


--
-- Name: cache_expiration_index; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX cache_expiration_index ON public.cache USING btree (expiration);


--
-- Name: cache_locks_expiration_index; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX cache_locks_expiration_index ON public.cache_locks USING btree (expiration);


--
-- Name: chat_messages_chat_conversation_id_created_at_index; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX chat_messages_chat_conversation_id_created_at_index ON public.chat_messages USING btree (chat_conversation_id, created_at);


--
-- Name: document_chunks_bank_id_financial_year_label_index; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX document_chunks_bank_id_financial_year_label_index ON public.document_chunks USING btree (bank_id, financial_year_label);


--
-- Name: document_chunks_content_hash_embedding_model_index; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX document_chunks_content_hash_embedding_model_index ON public.document_chunks USING btree (content_hash, embedding_model);


--
-- Name: document_chunks_embedding_hnsw_idx; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX document_chunks_embedding_hnsw_idx ON public.document_chunks USING hnsw (embedding public.vector_cosine_ops);


--
-- Name: failed_jobs_connection_queue_failed_at_index; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX failed_jobs_connection_queue_failed_at_index ON public.failed_jobs USING btree (connection, queue, failed_at);


--
-- Name: financial_metrics_bank_id_financial_year_label_index; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX financial_metrics_bank_id_financial_year_label_index ON public.financial_metrics USING btree (bank_id, financial_year_label);


--
-- Name: financial_metrics_metric_definition_id_verification_status_inde; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX financial_metrics_metric_definition_id_verification_status_inde ON public.financial_metrics USING btree (metric_definition_id, verification_status);


--
-- Name: ingestion_jobs_annual_report_id_status_index; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX ingestion_jobs_annual_report_id_status_index ON public.ingestion_jobs USING btree (annual_report_id, status);


--
-- Name: jobs_queue_index; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX jobs_queue_index ON public.jobs USING btree (queue);


--
-- Name: metric_evidence_annual_report_id_page_number_index; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX metric_evidence_annual_report_id_page_number_index ON public.metric_evidence USING btree (annual_report_id, page_number);


--
-- Name: report_pages_annual_report_id_char_count_index; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX report_pages_annual_report_id_char_count_index ON public.report_pages USING btree (annual_report_id, char_count);


--
-- Name: sessions_last_activity_index; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX sessions_last_activity_index ON public.sessions USING btree (last_activity);


--
-- Name: sessions_user_id_index; Type: INDEX; Schema: public; Owner: banklens
--

CREATE INDEX sessions_user_id_index ON public.sessions USING btree (user_id);


--
-- Name: annual_reports annual_reports_bank_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.annual_reports
    ADD CONSTRAINT annual_reports_bank_id_foreign FOREIGN KEY (bank_id) REFERENCES public.banks(id) ON DELETE CASCADE;


--
-- Name: annual_reports annual_reports_uploaded_by_foreign; Type: FK CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.annual_reports
    ADD CONSTRAINT annual_reports_uploaded_by_foreign FOREIGN KEY (uploaded_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: api_tokens api_tokens_user_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.api_tokens
    ADD CONSTRAINT api_tokens_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: chat_messages chat_messages_chat_conversation_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_chat_conversation_id_foreign FOREIGN KEY (chat_conversation_id) REFERENCES public.chat_conversations(id) ON DELETE CASCADE;


--
-- Name: document_chunks document_chunks_annual_report_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.document_chunks
    ADD CONSTRAINT document_chunks_annual_report_id_foreign FOREIGN KEY (annual_report_id) REFERENCES public.annual_reports(id) ON DELETE CASCADE;


--
-- Name: document_chunks document_chunks_bank_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.document_chunks
    ADD CONSTRAINT document_chunks_bank_id_foreign FOREIGN KEY (bank_id) REFERENCES public.banks(id) ON DELETE CASCADE;


--
-- Name: financial_metrics financial_metrics_annual_report_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.financial_metrics
    ADD CONSTRAINT financial_metrics_annual_report_id_foreign FOREIGN KEY (annual_report_id) REFERENCES public.annual_reports(id) ON DELETE CASCADE;


--
-- Name: financial_metrics financial_metrics_bank_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.financial_metrics
    ADD CONSTRAINT financial_metrics_bank_id_foreign FOREIGN KEY (bank_id) REFERENCES public.banks(id) ON DELETE CASCADE;


--
-- Name: financial_metrics financial_metrics_metric_definition_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.financial_metrics
    ADD CONSTRAINT financial_metrics_metric_definition_id_foreign FOREIGN KEY (metric_definition_id) REFERENCES public.metric_definitions(id) ON DELETE CASCADE;


--
-- Name: ingestion_jobs ingestion_jobs_annual_report_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.ingestion_jobs
    ADD CONSTRAINT ingestion_jobs_annual_report_id_foreign FOREIGN KEY (annual_report_id) REFERENCES public.annual_reports(id) ON DELETE CASCADE;


--
-- Name: metric_evidence metric_evidence_annual_report_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.metric_evidence
    ADD CONSTRAINT metric_evidence_annual_report_id_foreign FOREIGN KEY (annual_report_id) REFERENCES public.annual_reports(id) ON DELETE CASCADE;


--
-- Name: metric_evidence metric_evidence_financial_metric_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.metric_evidence
    ADD CONSTRAINT metric_evidence_financial_metric_id_foreign FOREIGN KEY (financial_metric_id) REFERENCES public.financial_metrics(id) ON DELETE CASCADE;


--
-- Name: report_pages report_pages_annual_report_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: banklens
--

ALTER TABLE ONLY public.report_pages
    ADD CONSTRAINT report_pages_annual_report_id_foreign FOREIGN KEY (annual_report_id) REFERENCES public.annual_reports(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict EE6tYITUVfAZhOa7RJEhW62E8mwLiiLvuPvPkETNgLCLiD4rfmczPWAA7DFtdI5

