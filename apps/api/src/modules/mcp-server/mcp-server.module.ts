import { Module } from '@nestjs/common';
import { McpModule } from '@nestjs/mcp';
import { CompanyTools } from './company.tools';
import { CompanyModule } from '../company/company.module';
import { ApplicationTools } from './application.tools';
import { ApplicationModule } from '../application/application.module';

@Module({
  imports: [
    McpModule.forRoot({ name: 'vacancy-tracker', version: '1.0.0' }),
    CompanyModule,
    ApplicationModule,
  ],
  providers: [CompanyTools, ApplicationTools],
})
export class McpServerModule {}
