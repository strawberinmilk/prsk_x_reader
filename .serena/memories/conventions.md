# Conventions

- NestJS DI: `@Injectable()` services, feature Module wrappers (e.g. ChatModule) exporting services; controllers registered in feature modules
- Cross-module imports use `src/...` absolute style (`src/core/llm/types/chat-message`)
- Japanese comments and JSDoc (docstring style `/** ... */` with @param/@returns) are standard
- Lore (characters/context) is DB-managed via TypeORM CRUD APIs; `docs/` Markdown files are initial seeds only and NOT committed to the repo
- System prompts are XML-tag structured (`<common_rules>`, `<character>`, `<context>` blocks) — keep this format when editing PromptService
- Story generation contract: LLM must return only JSON with `elements` and `characterIds` arrays (validated by isValidScene; parse is defensive against code fences / broken braces)
- Validation: DTOs use class-validator decorators with Japanese user-facing messages (class-validator + class-transformer in deps)
- Error style: throw BadRequestException/NotFoundException with message strings (Japanese in user-facing chat validation, English elsewhere)