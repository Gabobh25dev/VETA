import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { PartnerApplication } from './partner-applications/partner-application.entity';
import { PartnerApplicationsModule } from './partner-applications/partner-applications.module';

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
        entities: [PartnerApplication],
        synchronize: true,
      }),
    }),
    PartnerApplicationsModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
