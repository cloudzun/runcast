/**
 * RunCast service layer (T-002) public entry.
 *
 * - storage: favorites / last city / weather cache (safe localStorage access)
 * - openMeteo: fetchWeatherBundle() + WeatherFetchError
 * - geocoding: searchCities() + getCurrentPositionCity()
 */
export * from './storage';
export * from './openMeteo';
export * from './geocoding';
