export interface ShippingSetup {
  pickup: string; length: number; breadth: number; height: number; weight: number;
  enabled: boolean; since: string | null;
}
export interface Integrations {
  pixel: string; metaEnabled: boolean; ga4: string; gaEnabled: boolean;
  shipping: ShippingSetup; credentials: boolean; editable: boolean;
}
