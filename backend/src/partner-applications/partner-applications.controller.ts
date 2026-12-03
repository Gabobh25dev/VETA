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
import { CreatePartnerApplicationDto } from './dto/create-partner-application.dto';
import { UpdatePartnerStatusDto } from './dto/update-partner-status.dto';
import type { PartnerStatus } from './partner-application.entity';
import { PartnerApplicationsService } from './partner-applications.service';

@Controller('partner-applications')
export class PartnerApplicationsController {
  constructor(private readonly service: PartnerApplicationsService) {}

  @Post()
  create(@Body() dto: CreatePartnerApplicationDto) {
    return this.service.create(dto);
  }

  @Get()
  findAll(
    @Query('estado') estado?: PartnerStatus,
    @Query('distrito') distrito?: string,
  ) {
    return this.service.findAll({ estado, distrito });
  }

  @Get('stats')
  getStats() {
    return this.service.getStats();
  }

  @Get(':id')
  findOne(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdatePartnerStatusDto,
  ) {
    return this.service.updateStatus(id, dto.estado);
  }
}
