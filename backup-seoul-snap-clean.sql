--
-- PostgreSQL database dump
--

\restrict TeVLVZQIlsDcfnJW34q5osuEnQZbKys5clM8BIfyj6tMNck1Cdbvg4cWh0T2qWw

-- Dumped from database version 16.15
-- Dumped by pg_dump version 16.15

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

--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    amount integer DEFAULT 15000 NOT NULL,
    currency character(3) DEFAULT 'IDR'::bpchar NOT NULL,
    payer_name text DEFAULT ''::text NOT NULL,
    status text DEFAULT 'PENDING'::text NOT NULL,
    proof_filename text,
    proof_mime_type text,
    proof_size_bytes bigint,
    verified_at timestamp with time zone,
    verified_by text,
    rejection_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT payments_amount_check CHECK ((amount > 0)),
    CONSTRAINT payments_status_check CHECK ((status = ANY (ARRAY['PENDING'::text, 'PROOF_SUBMITTED'::text, 'VERIFIED'::text, 'REJECTED'::text])))
);


--
-- Name: photos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.photos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    shot_number integer NOT NULL,
    filename text NOT NULL,
    mime_type text NOT NULL,
    size_bytes bigint NOT NULL,
    qc_score integer,
    qc_status text DEFAULT 'PENDING'::text NOT NULL,
    qc_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT photos_qc_score_check CHECK (((qc_score >= 0) AND (qc_score <= 100))),
    CONSTRAINT photos_shot_number_check CHECK (((shot_number >= 1) AND (shot_number <= 4)))
);


--
-- Name: qc_runs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.qc_runs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    overall_status text NOT NULL,
    summary text,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    status text DEFAULT 'CREATED'::text NOT NULL,
    qc_status text DEFAULT 'PENDING'::text NOT NULL,
    qc_summary text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Data for Name: payments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.payments (id, session_id, amount, currency, payer_name, status, proof_filename, proof_mime_type, proof_size_bytes, verified_at, verified_by, rejection_reason, created_at, updated_at) FROM stdin;
708c2f72-7306-4d45-9466-6c0eac771a85	3d6e61dd-bc98-4f50-b76a-cadab10e5dd8	15000	IDR	Tegar	VERIFIED	708c2f72-7306-4d45-9466-6c0eac771a85-0922d313-fe8c-4133-b514-f05374cdc02a.png	image/png	68	2026-11-07 23:31:46.945617+00	admin	\N	2026-11-07 23:20:29.014121+00	2026-11-07 23:31:46.945617+00
\.


--
-- Data for Name: photos; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.photos (id, session_id, shot_number, filename, mime_type, size_bytes, qc_score, qc_status, qc_reason, created_at) FROM stdin;
a7b73a09-6f53-429e-a03b-188252c6d4c4	a18db4f4-4bee-467e-9622-c98ee46781ba	1	shot-1-2e55065a-0e20-411a-a156-93b6efe62a02.png	image/png	68	\N	PENDING	\N	2026-11-07 23:39:13.066331+00
\.


--
-- Data for Name: qc_runs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.qc_runs (id, session_id, overall_status, summary, payload, created_at) FROM stdin;
\.


--
-- Data for Name: sessions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.sessions (id, status, qc_status, qc_summary, created_at, updated_at) FROM stdin;
e16bbbc9-d6fb-412e-a0e7-1f757885e780	QC_PENDING	PENDING	\N	2026-11-03 06:46:49.107108+00	2026-11-03 06:46:49.154334+00
d96fcd8c-0a2e-4c88-8df1-04a71bc72f3b	QC_PENDING	PENDING	\N	2026-11-03 06:46:51.068198+00	2026-11-03 06:46:51.119296+00
b2610cff-fcb0-4081-8e2c-c7c1c88ff9bd	QC_PENDING	PENDING	\N	2026-11-03 06:49:45.513857+00	2026-11-03 06:49:45.554787+00
4d7c25f1-95fd-40a1-91f3-8a581923f530	QC_PENDING	PENDING	\N	2026-11-03 06:49:46.963614+00	2026-11-03 06:49:47.022347+00
b1c8fdde-e0fc-4022-8433-aa882afa57ed	QC_PENDING	PENDING	\N	2026-11-03 08:09:53.176079+00	2026-11-03 08:09:53.220603+00
3d6e61dd-bc98-4f50-b76a-cadab10e5dd8	CAPTURING	PENDING	\N	2026-11-07 23:20:09.02347+00	2026-11-07 23:20:09.02347+00
a18db4f4-4bee-467e-9622-c98ee46781ba	CAPTURING	PENDING	\N	2026-11-07 23:38:15.030417+00	2026-11-07 23:38:15.030417+00
\.


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: payments payments_session_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_session_id_key UNIQUE (session_id);


--
-- Name: photos photos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.photos
    ADD CONSTRAINT photos_pkey PRIMARY KEY (id);


--
-- Name: photos photos_session_id_shot_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.photos
    ADD CONSTRAINT photos_session_id_shot_number_key UNIQUE (session_id, shot_number);


--
-- Name: qc_runs qc_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.qc_runs
    ADD CONSTRAINT qc_runs_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);


--
-- Name: payments_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payments_created_at_idx ON public.payments USING btree (created_at);


--
-- Name: payments_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payments_status_idx ON public.payments USING btree (status);


--
-- Name: payments payments_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE RESTRICT;


--
-- Name: photos photos_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.photos
    ADD CONSTRAINT photos_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE CASCADE;


--
-- Name: qc_runs qc_runs_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.qc_runs
    ADD CONSTRAINT qc_runs_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict TeVLVZQIlsDcfnJW34q5osuEnQZbKys5clM8BIfyj6tMNck1Cdbvg4cWh0T2qWw

