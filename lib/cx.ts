// Une clases y omite las vacías: cx("btn", activo && "btn-primary").
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");
