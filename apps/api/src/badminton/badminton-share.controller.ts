import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { BadmintonService } from './badminton.service';

@ApiTags('badminton')
@Controller('badminton/share')
export class BadmintonShareController {
  constructor(private readonly badminton: BadmintonService) {}

  @Get(':shareSlug')
  get(@Param('shareSlug') shareSlug: string) {
    return this.badminton.getPublic(shareSlug);
  }
}
