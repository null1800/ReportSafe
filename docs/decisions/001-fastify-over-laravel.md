# Decision 001: Fastify + TypeScript over Laravel

## Context
The original prototype used Laravel 11 + MySQL. While functional, the roadmap identified critical architectural issues: persistent device identifiers, absence of PostGIS spatial primitives, unstructured validation, and an unmaintained legacy code surface. A clean, modular rebuild on Node.js/TypeScript was evaluated against refactoring the PHP/Laravel codebase.

## Decision
Adopt **Fastify + TypeScript + Zod + Drizzle ORM**.

## Rationale
1. **Schema-First Validation**: Fastify integrates natively with Zod/TypeBox for compile-time and runtime validation.
2. **Performance & Footprint**: Fastify's low overhead and asynchronous event loop handle high-throughput I/O with minimal memory consumption.
3. **TypeScript End-to-End**: A unified language stack between the backend API and future web dashboard / mobile app components reduces context-switching and simplifies contract sharing.
4. **Clean Slate for Assessment**: Eliminates legacy technical debt and makes the privacy architecture transparent and defensible during viva evaluation.
