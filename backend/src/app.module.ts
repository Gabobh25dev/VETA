import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnalyticsModule } from './analytics/analytics.module';
import { AppController } from './app.controller';
import { ExistingClient } from './existing-clients/existing-client.entity';
import { Hotspot } from './hotspots/hotspot.entity';
import { PartnerApplication } from './partner-applications/partner-application.entity';
import { PartnerApplicationsModule } from './partner-applications/partner-applications.module';
import { WifiSession } from './wifi-sessions/wifi-session.entity';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('POSTGRES_HOST', 'localhost'),
        port: Number(config.get<string>('POSTGRES_PORT', '5432')),
        username: config.get<string>('POSTGRES_USER', 'veta'),
        password: config.get<string>('POSTGRES_PASSWORD', 'veta_secret'),
        database: config.get<string>('POSTGRES_DB', 'veta_db'),
        entities: [PartnerApplication, Hotspot, WifiSession, ExistingClient],
        synchronize: true,
      }),
    }),
    PartnerApplicationsModule,
    AnalyticsModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
