import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  cricketCreateStandaloneSchema,
  type CricketCreateStandaloneInput,
} from '@bracket/shared';
import { z } from 'zod';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CricketService } from './cricket.service';

const eventNameSchema = z.object({
  name: z.string().trim().min(1).max(60),
});
const squadPlayerSchema = z.object({
  id: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(80),
});

@ApiTags('cricket-events')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('cricket/events')
export class CricketEventsController {
  constructor(private readonly cricket: CricketService) {}

  @Get()
  list(@CurrentUser() user: { id: string }) {
    return this.cricket.listEvents(user.id);
  }

  @Post()
  create(
    @CurrentUser() user: { id: string },
    @Body(new ZodValidationPipe(eventNameSchema)) body: { name: string },
  ) {
    return this.cricket.createEvent(user.id, body.name);
  }

  @Get('by-slug/:slug')
  resumeBySlug(
    @CurrentUser() user: { id: string },
    @Param('slug') slug: string,
  ) {
    return this.cricket.resumeEventBySlug(user.id, slug);
  }

  @Get(':id')
  get(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.cricket.getEvent(user.id, id);
  }

  @Delete(':id')
  remove(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.cricket.removeEvent(user.id, id);
  }

  @Post(':id/players/remove')
  removePlayer(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body(new ZodValidationPipe(z.object({ name: z.string().trim().min(1).max(80) }))) body: { name: string },
  ) {
    return this.cricket.removeSquadPlayer(user.id, id, body.name);
  }

  @Patch(':id/players')
  renamePlayer(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body(new ZodValidationPipe(squadPlayerSchema)) body: { id: string; name: string },
  ) {
    return this.cricket.renameSquadPlayer(user.id, id, body.id, body.name);
  }

  @Post(':id/start')
  start(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body(new ZodValidationPipe(cricketCreateStandaloneSchema))
    body: CricketCreateStandaloneInput,
  ) {
    return this.cricket.startEvent(user.id, id, body);
  }

  @Post(':id/resume')
  resume(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.cricket.resumeEvent(user.id, id);
  }
}
