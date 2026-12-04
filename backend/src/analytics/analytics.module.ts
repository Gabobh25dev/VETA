import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExistingClient } from '../existing-clients/existing-client.entity';
import { Hotspot } from '../hotspots/hotspot.entity';
import { PartnerApplication } from '../partner-applications/partner-application.entity';
import { WifiSession } from '../wifi-sessions/wifi-session.entity';
import { WifiSessionsController } from '../wifi-sessions/wifi-sessions.controller';
import { WifiSessionsService } from '../wifi-sessions/wifi-sessions.service';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Hotspot,
      WifiSession,
      PartnerApplication,
      ExistingClient,
    ]),
  ],
  controllers: [AnalyticsController, WifiSessionsController],
  providers: [AnalyticsService, WifiSessionsService],
  exports: [AnalyticsService, WifiSessionsService],
})
export class AnalyticsModule {}
