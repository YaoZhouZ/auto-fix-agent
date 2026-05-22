import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get('health')
  getHealth() {
    return {
      status: 'ok',
      service: 'autofix-agent-server',
      timestamp: new Date().toISOString(),
    };
  }
}
