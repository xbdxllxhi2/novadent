"""Failures the frontend knows by code (`core/backend-error.ts`): `{"code": ..., "params": {...}}`."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

STATUS = {
    "notFound": 404,
    "forbidden": 403,
    "unauthenticated": 401,
    "badCredentials": 401,
    "tooManyAttempts": 429,
    "validation": 422,
    "weakPassword": 422,
}


class ApiError(Exception):
    """Any code without its own status is a business rule refusing the request: 409."""

    def __init__(self, code: str, **params: object) -> None:
        super().__init__(code)
        self.code = code
        self.params = params


def install(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    def api_error(_: Request, e: ApiError) -> JSONResponse:
        return JSONResponse({"code": e.code, "params": e.params}, STATUS.get(e.code, 409))

    @app.exception_handler(RequestValidationError)
    def invalid(_: Request, e: RequestValidationError) -> JSONResponse:
        # Field names only: the rejected values may be medical.
        field = ".".join(str(part) for part in e.errors()[0]["loc"][1:])
        return JSONResponse({"code": "validation", "params": {"field": field}}, 422)
