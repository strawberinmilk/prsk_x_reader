import { Injectable, NotFoundException } from '@nestjs/common';
import { Character } from './types/character';
import * as fs from 'fs';
import { join } from 'path';

@Injectable()
export class CharacterService {
  private readonly characters: Character[] = [
    {
      id: 'kanade-yoisaki',
      name: '宵崎奏',
      contextIds: ['project-sekai', 'niigo'],

      prompt: fs.readFileSync(join(__dirname, 'docs', 'kanade.md'), 'utf-8'),
    },

    {
      id: 'mafuyu-asahina',
      name: '朝比奈まふゆ',
      contextIds: ['project-sekai', 'miyamasuzaka-high-school', 'niigo'],

      prompt: fs.readFileSync(join(__dirname, 'docs', 'mafuyu.md'), 'utf-8'),
    },

    {
      id: 'mizuki-akiyama',
      name: '暁山瑞希',
      contextIds: ['project-sekai', 'kamiyama-high-school', 'niigo'],
      prompt: fs.readFileSync(join(__dirname, 'docs', 'mizuki.md'), 'utf-8'),
    },

    {
      id: 'ena-shinonome',
      name: '東雲絵名',
      contextIds: ['project-sekai', 'kamiyama-high-school', 'niigo'],

      prompt: fs.readFileSync(join(__dirname, 'docs', 'ena.md'), 'utf-8'),
    },
  ];

  findById(id: string): Character {
    const character = this.characters.find((character) => character.id === id);

    if (!character) {
      throw new NotFoundException(`Character not found: ${id}`);
    }

    return character;
  }
}
