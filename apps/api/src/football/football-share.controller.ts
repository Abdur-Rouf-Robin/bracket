import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { FootballService } from './football.service';

@ApiTags('football')
@Controller('football/share')
export class FootballShareController {
  constructor(private readonly football: FootballService) {}

  @Get(':shareSlug')
  get(@Param('shareSlug') shareSlug: string) {
    return this.football.getPublic(shareSlug);
  }
}
