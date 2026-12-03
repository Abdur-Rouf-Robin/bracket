import { Module } from '@nestjs/common';
import { FeatherController } from './feather.controller';
import { FeatherService } from './feather.service';

@Module({
  controllers: [FeatherController],
  providers: [FeatherService],
})
export class FeatherModule {}
