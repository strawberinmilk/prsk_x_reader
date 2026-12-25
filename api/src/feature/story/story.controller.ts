import { Body, Controller, Post } from '@nestjs/common';
import { StoryService } from './story.service';
import { GenerateStoryRequestDto } from './types/story.dto';

@Controller('story')
export class StoryController {
  constructor(private readonly storyService: StoryService) {}

  /**
   * 物語を生成する
   * @param body 生成リクエスト（DTOで入力検証）
   * @returns 生成されたシーン
   */
  @Post('generate')
  async generate(@Body() body: GenerateStoryRequestDto) {
    return this.storyService.generate(
      body.characterIds,
      body.prompt,
      body.contextIds ?? [],
    );
  }
}
