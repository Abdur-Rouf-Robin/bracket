import { Module } from '@nestjs/common';
import { FootballController } from './football.controller';
import { FootballEventsController } from './football-events.controller';
import { FootballShareController } from './football-share.controller';
import { FootballService } from './football.service';

@Module({
  controllers: [FootballEventsController, FootballShareController, FootballController],
  providers: [FootballService],
})
export class FootballModule {}
