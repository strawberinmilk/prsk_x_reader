import { Body, Controller, Post } from '@nestjs/common';
import { StoryService } from './story.service';

interface GenerateStoryRequest {
  characterIds: string[];
  prompt: string;
}

@Controller('story')
export class StoryController {
  constructor(private readonly storyService: StoryService) {}

  @Post('generate')
  async generate(@Body() body: GenerateStoryRequest) {
    return this.storyService.generate(body.characterIds, body.prompt);
  }
}
