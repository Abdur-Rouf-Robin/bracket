import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CricketService } from './cricket.service';

@ApiTags('cricket-series')
@Controller('cricket/series')
export class CricketSeriesController {
  constructor(private readonly cricket: CricketService) {}

  @Get('tournaments/:slug/mvp')
  tournamentMvp(@Param('slug') slug: string) {
    return this.cricket.tournamentMvp(slug);
  }

  @Get(':shareSlug')
  get(@Param('shareSlug') shareSlug: string) {
    return this.cricket.getPublicSeries(shareSlug);
  }
}
