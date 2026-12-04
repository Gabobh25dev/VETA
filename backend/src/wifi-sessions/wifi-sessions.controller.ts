import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { HotspotType } from '../hotspots/hotspot.entity';
import { CreateWifiSessionDto } from './dto/create-wifi-session.dto';
import { LoginWifiSessionDto } from './dto/login-wifi-session.dto';
import { WifiSessionsService } from './wifi-sessions.service';

@Controller('wifi-sessions')
export class WifiSessionsController {
  constructor(private readonly service: WifiSessionsService) {}

  @Post()
  create(@Body() dto: CreateWifiSessionDto) {
    return this.service.create(dto);
  }

  @Get('check/:dni')
  checkByDni(@Param('dni') dni: string) {
    return this.service.checkByDni(dni);
  }

  @Post('login')
  login(@Body() dto: LoginWifiSessionDto) {
    return this.service.login(dto);
  }

  @Get('recent')
  findRecent(@Query('limit') limit?: string) {
    return this.service.findRecent(limit ? Number(limit) : 30);
  }

  @Get('leads')
  findLeads(
    @Query('departamento') departamento?: string,
    @Query('tipo') tipo?: HotspotType,
    @Query('soloRecurrentes') soloRecurrentes?: string,
    @Query('limit') limit?: string,
  ) {
    return this.service.findLeads({
      departamento,
      tipo,
      soloRecurrentes: soloRecurrentes === 'true',
      limit: limit ? Number(limit) : 50,
    });
  }

  @Patch(':id/revoke')
  revokeConsent(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.revokeConsent(id);
  }
}
