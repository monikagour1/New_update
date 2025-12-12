export interface DirectoryList {
id: string;
name: string;
platform_url: string;
}


export interface DirectoryInput {
businessName: string;
businessAddress: string;
phoneNumber: string;
website: string;
directories: DirectoryList[];
}


export type NAPError = {
field: "name" | "address" | "phone" | "website";
type: "missing" | "mismatch";
description: string;
found_value: string | null;
expected_value: string;
};


export type NAPAuditResultAI = {
id: string;
platform_listing_url: string | null;
errors: NAPError[];
};