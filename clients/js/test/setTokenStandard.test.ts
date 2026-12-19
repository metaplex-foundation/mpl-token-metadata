import {
  generateSigner,
  none,
  percentAmount,
  publicKey,
  some,
} from '@metaplex-foundation/umi';
import test from 'ava';
import {
  Metadata,
  TokenStandard,
  createMasterEditionV3,
  createV1,
  fetchMetadata,
  findMasterEditionPda,
  findMetadataPda,
  mintV1,
  setTokenStandard,
} from '@metaplex-foundation/mpl-token-metadata';
import { createUmi } from './_setup';

test('it cannot change the token standard of a ProgrammableNonFungible', async (t) => {
  // Given a created ProgrammableNonFungible.
  const umi = await createUmi();
  const mint = generateSigner(umi);
  await createV1(umi, {
    mint,
    name: 'My NFT',
    uri: 'https://example.com/my-nft.json',
    sellerFeeBasisPoints: percentAmount(5.5),
    tokenStandard: TokenStandard.ProgrammableNonFungible,
  }).sendAndConfirm(umi);

  // When we mint one token.
  await mintV1(umi, {
    mint: mint.publicKey,
    tokenOwner: umi.identity.publicKey,
    amount: 1,
    tokenStandard: TokenStandard.ProgrammableNonFungible,
  }).sendAndConfirm(umi);

  // And we set the token standard.
  const result = setTokenStandard(umi, {
    mint: mint.publicKey,
  }).sendAndConfirm(umi);

  await t.throwsAsync(result, { name: 'InstructionNotSupported' });
});

test('it can turn a FungibleAsset into a NonFungible', async (t) => {
  // Given a created FungibleAsset.
  const umi = await createUmi();
  const mint = generateSigner(umi);
  await createV1(umi, {
    mint,
    name: 'My Fungible Asset',
    uri: 'https://example.com/my-fungible-asset.json',
    sellerFeeBasisPoints: percentAmount(5.5),
    tokenStandard: TokenStandard.FungibleAsset,
  }).sendAndConfirm(umi);

  // When we mint one token.
  await mintV1(umi, {
    mint: mint.publicKey,
    tokenOwner: umi.identity.publicKey,
    amount: 1,
    tokenStandard: TokenStandard.FungibleAsset,
  }).sendAndConfirm(umi);

  const metadataBefore = findMetadataPda(umi, { mint: mint.publicKey });
  const metadataAccountBefore = await fetchMetadata(umi, metadataBefore);
  t.like(metadataAccountBefore, <Metadata>{
    publicKey: publicKey(metadataBefore),
    updateAuthority: publicKey(umi.identity),
    mint: publicKey(mint),
    tokenStandard: some(TokenStandard.FungibleAsset),
    name: 'My Fungible Asset',
    uri: 'https://example.com/my-fungible-asset.json',
    sellerFeeBasisPoints: 550,
    primarySaleHappened: false,
    isMutable: true,
    creators: some([
      { address: publicKey(umi.identity), verified: true, share: 100 },
    ]),
    collection: none(),
    uses: none(),
    collectionDetails: none(),
  });

  // When we add a Master Edition.
  await createMasterEditionV3(umi, {
    mint: mint.publicKey,
    mintAuthority: umi.identity,
    maxSupply: null,
  }).sendAndConfirm(umi);

  // And we set the token standard.
  const edition = findMasterEditionPda(umi, { mint: mint.publicKey });
  await setTokenStandard(umi, {
    mint: mint.publicKey,
    edition,
  }).sendAndConfirm(umi);

  const metadataAfter = findMetadataPda(umi, { mint: mint.publicKey });
  const metadataAccountAfter = await fetchMetadata(umi, metadataAfter);
  t.like(metadataAccountAfter, <Metadata>{
    publicKey: publicKey(metadataAfter),
    updateAuthority: publicKey(umi.identity),
    mint: publicKey(mint),
    tokenStandard: some(TokenStandard.NonFungible),
    name: 'My Fungible Asset',
    uri: 'https://example.com/my-fungible-asset.json',
    sellerFeeBasisPoints: 550,
    primarySaleHappened: false,
    isMutable: true,
    creators: some([
      { address: publicKey(umi.identity), verified: true, share: 100 },
    ]),
    collection: none(),
    uses: none(),
    collectionDetails: none(),
  });
});

test('it cannot turn a FungibleAsset with a supply great than 1 into a NonFungible', async (t) => {
  // Given a created FungibleAsset.
  const umi = await createUmi();
  const mint = generateSigner(umi);
  await createV1(umi, {
    mint,
    name: 'My Fungible Asset',
    uri: 'https://example.com/my-fungible-asset.json',
    sellerFeeBasisPoints: percentAmount(5.5),
    tokenStandard: TokenStandard.FungibleAsset,
  }).sendAndConfirm(umi);

  // When we mint one token.
  await mintV1(umi, {
    mint: mint.publicKey,
    tokenOwner: umi.identity.publicKey,
    amount: 2,
    tokenStandard: TokenStandard.FungibleAsset,
  }).sendAndConfirm(umi);

  const metadataBefore = findMetadataPda(umi, { mint: mint.publicKey });
  const metadataAccountBefore = await fetchMetadata(umi, metadataBefore);
  t.like(metadataAccountBefore, <Metadata>{
    publicKey: publicKey(metadataBefore),
    updateAuthority: publicKey(umi.identity),
    mint: publicKey(mint),
    tokenStandard: some(TokenStandard.FungibleAsset),
    name: 'My Fungible Asset',
    uri: 'https://example.com/my-fungible-asset.json',
    sellerFeeBasisPoints: 550,
    primarySaleHappened: false,
    isMutable: true,
    creators: some([
      { address: publicKey(umi.identity), verified: true, share: 100 },
    ]),
    collection: none(),
    uses: none(),
    collectionDetails: none(),
  });

  // When we add a Master Edition.
  const result = createMasterEditionV3(umi, {
    mint: mint.publicKey,
    mintAuthority: umi.identity,
    maxSupply: null,
  }).sendAndConfirm(umi);

  await t.throwsAsync(result, { name: 'EditionsMustHaveExactlyOneToken' });
});
