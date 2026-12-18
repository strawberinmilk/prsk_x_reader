# Conventions

- NestJS DI: `@Injectable()` services, feature Module wrappers (e.g. ChatModule) exporting services; controllers registered in feature modules
- Cross-module imports use `src/...` absolute style (`src/core/llm/types/chat-message`)
- Japanese comments and JSDoc (docstring style `/** ... */` with @param/@returns) are standard
- Character/scene prompts live as Markdown files in `docs/` next to the service; loaded at runtime
- System prompts are XML-tag structured (`<common_rules>`, `<character>`, `<context>` blocks) — keep this format when editing PromptService
- Story generation contract: LLM must return only JSON `{elements: [{type: "narration"|"dialogue", ...}]}`
- Validation: DTOs are plain classes without class-validator decorators (no runtime validation currently)
- Error style: throw BadRequestException/NotFoundException with message strings (Japanese in user-facing chat validation, English elsewhere)