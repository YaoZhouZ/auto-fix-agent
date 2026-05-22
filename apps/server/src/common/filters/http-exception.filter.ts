import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';

type HttpRequest = {
  url: string;
};

type HttpResponse = {
  status: (statusCode: number) => {
    json: (body: unknown) => void;
  };
};

type ErrorResponseBody = {
  message?: string | string[];
  error?: string;
};

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const response = context.getResponse<HttpResponse>();
    const request = context.getRequest<HttpRequest>();

    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : undefined;

    const responseBody = this.normalizeResponse(exceptionResponse);

    if (!(exception instanceof HttpException)) {
      this.logger.error(exception);
    }

    response.status(statusCode).json({
      success: false,
      statusCode,
      error: responseBody.error ?? HttpStatus[statusCode] ?? 'Error',
      message: responseBody.message ?? 'Internal server error',
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }

  private normalizeResponse(response: unknown): ErrorResponseBody {
    if (typeof response === 'string') {
      return { message: response };
    }

    if (response && typeof response === 'object') {
      return response as ErrorResponseBody;
    }

    return {};
  }
}
