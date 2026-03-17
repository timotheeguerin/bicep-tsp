# Test.Rp1 @ 2021-10-31

## Resource Test.Rp1/discriminatedUnionTestType@2021-10-31
* **Readable Scope(s)**: ResourceGroup
* **Writable Scope(s)**: ResourceGroup
### Properties
* **apiVersion**: '2021-10-31' (ReadOnly, DeployTimeConstant): The resource api version
* **id**: string (ReadOnly, DeployTimeConstant): The resource id
* **location**: string (Required): The geo-location where the resource lives
* **name**: string (Required, DeployTimeConstant): The resource name
* **properties**: [DiscriminatedUnionTestTypeProperties](#discriminateduniontesttypeproperties): The resource-specific properties for this resource.
* **systemData**: [SystemData](#systemdata) (ReadOnly): Azure Resource Manager metadata containing createdBy and modifiedBy information.
* **tags**: [TrackedResourceTags](#trackedresourcetags): Resource tags.
* **type**: 'Test.Rp1/discriminatedUnionTestType' (ReadOnly, DeployTimeConstant): The resource type

## Resource Test.Rp1/readOnlyTestType@2021-10-31
* **Readable Scope(s)**: ResourceGroup
* **Writable Scope(s)**: None
### Properties
* **apiVersion**: '2021-10-31' (ReadOnly, DeployTimeConstant): The resource api version
* **id**: string (ReadOnly, DeployTimeConstant): The resource id
* **location**: string (ReadOnly): The geo-location where the resource lives
* **name**: string (Required, DeployTimeConstant): The resource name
* **properties**: [ReadOnlyTestTypeProperties](#readonlytesttypeproperties) (ReadOnly): The resource-specific properties for this resource.
* **systemData**: [SystemData](#systemdata) (ReadOnly): Azure Resource Manager metadata containing createdBy and modifiedBy information.
* **tags**: [TrackedResourceTags](#trackedresourcetags) (ReadOnly): Resource tags.
* **type**: 'Test.Rp1/readOnlyTestType' (ReadOnly, DeployTimeConstant): The resource type

## Resource Test.Rp1/subscriptionScopeType@2021-10-31
* **Readable Scope(s)**: Subscription
* **Writable Scope(s)**: Subscription
### Properties
* **apiVersion**: '2021-10-31' (ReadOnly, DeployTimeConstant): The resource api version
* **id**: string (ReadOnly, DeployTimeConstant): The resource id
* **name**: string (Required, DeployTimeConstant): The resource name
* **properties**: any: The resource-specific properties for this resource.
* **systemData**: [SystemData](#systemdata) (ReadOnly): Azure Resource Manager metadata containing createdBy and modifiedBy information.
* **type**: 'Test.Rp1/subscriptionScopeType' (ReadOnly, DeployTimeConstant): The resource type

## Resource Test.Rp1/tenantScopeType@2021-10-31
* **Readable Scope(s)**: Tenant
* **Writable Scope(s)**: Tenant
### Properties
* **apiVersion**: '2021-10-31' (ReadOnly, DeployTimeConstant): The resource api version
* **id**: string (ReadOnly, DeployTimeConstant): The resource id
* **name**: string (Required, DeployTimeConstant): The resource name
* **properties**: any: The resource-specific properties for this resource.
* **systemData**: [SystemData](#systemdata) (ReadOnly): Azure Resource Manager metadata containing createdBy and modifiedBy information.
* **type**: 'Test.Rp1/tenantScopeType' (ReadOnly, DeployTimeConstant): The resource type

## Resource Test.Rp1/testType1@2021-10-31
* **Readable Scope(s)**: ResourceGroup
* **Writable Scope(s)**: ResourceGroup
### Properties
* **apiVersion**: '2021-10-31' (ReadOnly, DeployTimeConstant): The resource api version
* **id**: string (ReadOnly, DeployTimeConstant): The resource id
* **location**: string (Required): The geo-location where the resource lives
* **name**: string {minLength: 1, maxLength: 12, pattern: "^[a-z][a-z0-9]*$"} (Required, DeployTimeConstant): The resource name
* **properties**: [TestType1Properties](#testtype1properties): The resource-specific properties for this resource.
* **systemData**: [SystemData](#systemdata) (ReadOnly): Azure Resource Manager metadata containing createdBy and modifiedBy information.
* **tags**: [TrackedResourceTags](#trackedresourcetags): Resource tags.
* **type**: 'Test.Rp1/testType1' (ReadOnly, DeployTimeConstant): The resource type

## Resource Test.Rp1/writeOnlyTestType@2021-10-31
* **Readable Scope(s)**: None
* **Writable Scope(s)**: ResourceGroup
### Properties
* **apiVersion**: '2021-10-31' (ReadOnly, DeployTimeConstant): The resource api version
* **id**: string (ReadOnly, DeployTimeConstant): The resource id
* **location**: string (Required): The geo-location where the resource lives
* **name**: string (Required, DeployTimeConstant): The resource name
* **properties**: [WriteOnlyTestTypeProperties](#writeonlytesttypeproperties): The resource-specific properties for this resource.
* **systemData**: [SystemData](#systemdata) (ReadOnly): Azure Resource Manager metadata containing createdBy and modifiedBy information.
* **tags**: [TrackedResourceTags](#trackedresourcetags): Resource tags.
* **type**: 'Test.Rp1/writeOnlyTestType' (ReadOnly, DeployTimeConstant): The resource type

## Function listArrayOfFoos (Test.Rp1/testType1@2021-10-31)
* **Resource**: Test.Rp1/testType1
* **ApiVersion**: 2021-10-31
* **Input**: any
* **Output**: [FoosResponse](#foosresponse)[]

## Function listFoos (Test.Rp1/testType1@2021-10-31)
* **Resource**: Test.Rp1/testType1
* **ApiVersion**: 2021-10-31
* **Input**: [FoosRequest](#foosrequest)
* **Output**: [FoosResponse](#foosresponse)

## DiscriminatedUnionTestTypeProperties
* **Discriminator**: type

### Base Properties
* **bar**: string
* **foo**: string

### DiscriminatedUnionTestTypePropertiesBranchWithInheritedProps
#### Properties
* **baz**: string
* **quux**: string
* **type**: 'inherited' (Required): Discriminator property for DiscriminatedUnionTestTypeProperties.

### DiscriminatedUnionTestTypePropertiesBranchWithAllInlineProps
#### Properties
* **buzz**: string
* **fizz**: string
* **pop**: string
* **type**: 'inline' (Required): Discriminator property for DiscriminatedUnionTestTypeProperties.

### DiscriminatedUnionTestTypePropertiesBranchWithOverride
#### Properties
* **fooOverride**: int
* **type**: 'override' (Required): Discriminator property for DiscriminatedUnionTestTypeProperties.


## EncryptionProperties
### Properties
* **keyVaultProperties**: [KeyVaultProperties](#keyvaultproperties): Key vault properties.
* **status**: 'disabled' | 'enabled': Indicates whether or not the encryption is enabled for container registry.

## FoosRequest
### Properties
* **locationData**: [LocationData](#locationdata)
* **someString**: string (Required)

## FoosResponse
### Properties
* **someString**: string

## KeyVaultProperties
### Properties
* **identity**: string: The client ID of the identity which will be used to access key vault.
* **keyIdentifier**: string: Key vault uri to access the encryption key.

## LocationData
### Properties
* **city**: string: The city or locality where the resource is located.
* **countryOrRegion**: string: The country or region where the resource is located.
* **district**: string: The district, state, or province where the resource is located.
* **name**: string (Required): A canonical name for the geographic or physical location.

## ReadOnlyTestTypeProperties
### Properties
* **plan**: string

## SystemData
### Properties
* **createdAt**: string: The timestamp of resource creation (UTC).
* **createdBy**: string: The identity that created the resource.
* **createdByType**: 'Application' | 'Key' | 'ManagedIdentity' | 'User' | string: The type of identity that created the resource.
* **lastModifiedAt**: string: The timestamp of resource last modification (UTC)
* **lastModifiedBy**: string: The identity that last modified the resource.
* **lastModifiedByType**: 'Application' | 'Key' | 'ManagedIdentity' | 'User' | string: The type of identity that last modified the resource.

## TestType1Properties
### Properties
* **base64EncodedBytes**: string (ReadOnly)
* **basicString**: string
* **binaryBuffer**: string (ReadOnly)
* **encryptionProperties**: [EncryptionProperties](#encryptionproperties)
* **locationData**: [LocationData](#locationdata) (ReadOnly)
* **password**: string {sensitive}
* **percentageProperty**: int (ReadOnly)
* **skuTier**: string
* **stringEnum**: 'Bar' | 'Foo' | string
* **subnetId**: string (ReadOnly)
* **uuidProperty**: string

## TrackedResourceTags
### Properties
### Additional Properties
* **Additional Properties Type**: string

## TrackedResourceTags
### Properties
### Additional Properties
* **Additional Properties Type**: string

## TrackedResourceTags
### Properties
### Additional Properties
* **Additional Properties Type**: string

## TrackedResourceTags
### Properties
### Additional Properties
* **Additional Properties Type**: string

## WriteOnlyTestTypeProperties
### Properties
* **basicString**: string
* **encryptionProperties**: [EncryptionProperties](#encryptionproperties)
* **password**: string {sensitive}
* **skuTier**: string
* **stringEnum**: 'Bar' | 'Foo' | string
* **uuidProperty**: string

