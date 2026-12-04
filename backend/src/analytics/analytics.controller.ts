import { Controller, Get, Post, Query } from '@nestjs/common';
import type { HotspotType } from '../hotspots/hotspot.entity';
import { AnalyticsService } from './analytics.service';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly service: AnalyticsService) {}

  @Get('overview')
  getOverview(
    @Query('days') days?: string,
    @Query('departamento') departamento?: string,
    @Query('tipo') tipo?: HotspotType,
  ) {
    return this.service.getOverview({
      days: days ? Number(days) : 30,
      departamento,
      tipo,
    });
  }

  @Get('hotspots')
  listHotspots() {
    return this.service.listHotspots();
  }

  @Get('existing-clients')
  getExistingClients(@Query('departamento') departamento?: string) {
    return this.service.getExistingClientsGeoJson(departamento);
  }

  @Post('seed')
  seed() {
    return this.service.seedIfEmpty(false);
  }
}
