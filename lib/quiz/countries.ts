import flags from "flag-icons/country.json";

export const countries = flags.filter(country => country.iso).map(country => country.code.toUpperCase());
const names = new Intl.DisplayNames("fr", { type: "region" });
export const countryName = (code: string) => names.of(code) ?? code;
