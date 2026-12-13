import { Module } from '@nestjs/common';
import { BadmintonController } from './badminton.controller';
import { BadmintonEventsController } from './badminton-events.controller';
import { BadmintonShareController } from './badminton-share.controller';
import { BadmintonService } from './badminton.service';

@Module({
  controllers: [BadmintonEventsController, BadmintonShareController, BadmintonController],
  providers: [BadmintonService],
})
export class BadmintonModule {}
