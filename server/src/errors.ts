import {
  ApiError,
  type ApiErrorBody,
  type ErrorCode,
  type OperationName,
} from '../../contracts/operations.ts';

/** The operations that help after an error (docs/SPEC.md, "Errors and limits"); `preview_` errors name the operation
    that was refused instead. */
const NEXT: Partial<Record<ErrorCode, OperationName[]>> = {
  project_not_found: ['list_projects'],
  root_missing: ['list_projects', 'delete_project'],
  part_required: ['create_project'],
  already_linked: ['list_projects'],
  no_layout: ['create_design_system', 'update_project_map'],
  file_required: ['create_value'],
  value_not_found: ['list_values'],
  part_not_found: ['list_parts'],
  preset_not_found: ['list_presets'],
  look_not_found: ['update_look'],
  value_exists: ['update_value'],
  part_exists: ['list_parts'],
  has_design_system: ['create_part'],
  older_version: ['update_design_system'],
  not_from_preset: ['create_part'],
};

/** An error the caller is told as it is. */
export const refuse = (
  code: ErrorCode,
  message: string,
  list: string[] = [],
  next: OperationName[] = NEXT[code] ?? [],
): ApiError => new ApiError(code, message, list, next);

/** Any thrown thing as it is sent. What was not foreseen says no more than that; its own text goes to the log. */
export function errorBody(error: unknown): ApiErrorBody {
  if (error instanceof ApiError) {
    const { code, message, next, list, reason } = error;
    return { code, message, next, list, ...(reason && { reason }) };
  }
  console.error(error);
  return { code: 'failed', message: 'The program failed on this request.', next: [], list: [] };
}
