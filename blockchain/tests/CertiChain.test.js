const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-network-helpers");

describe("CertiChain", function () {
  // Deterministic SHA-256 fingerprints (hex, 32 bytes) used across tests.
  const HASH_A = "0x" + "a".repeat(64);
  const HASH_B = "0x" + "b".repeat(64);
  const HASH_C = "0x" + "c".repeat(64);
  const CERT_ID = "CC-2026-000001";
  const CERT_ID_2 = "CC-2026-000002";
  const METADATA_URI = "certichain://CC-2026-000001";

  async function deployFixture() {
    const [owner, institution, otherInstitution, stranger] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("CertiChain");
    const certiChain = await Factory.deploy();
    await certiChain.waitForDeployment();

    await (await certiChain.authorizeInstitution(institution.address, "Northbridge University")).wait();
    await (await certiChain.authorizeInstitution(otherInstitution.address, "TechSphere Institute")).wait();

    return { certiChain, owner, institution, otherInstitution, stranger };
  }

  describe("Deployment and institution authorization", function () {
    it("makes the deployer an authorized institution by default", async function () {
      const { certiChain, owner } = await loadFixture(deployFixture);
      expect(await certiChain.authorizedInstitutions(owner.address)).to.equal(true);
      expect(await certiChain.owner()).to.equal(owner.address);
    });

    it("lets the owner authorize and deauthorize an institution", async function () {
      const { certiChain, otherInstitution } = await loadFixture(deployFixture);
      expect(await certiChain.authorizedInstitutions(otherInstitution.address)).to.equal(true);
      expect(await certiChain.institutionNames(otherInstitution.address)).to.equal("TechSphere Institute");

      await expect(certiChain.connect(otherInstitution).deauthorizeInstitution(otherInstitution.address)).to.be.reverted;

      await expect(certiChain.deauthorizeInstitution(otherInstitution.address))
        .to.emit(certiChain, "InstitutionDeauthorized")
        .withArgs(otherInstitution.address);
      expect(await certiChain.authorizedInstitutions(otherInstitution.address)).to.equal(false);
    });

    it("rejects authorization changes from non-owners", async function () {
      const { certiChain, institution, stranger } = await loadFixture(deployFixture);
      await expect(
        certiChain.connect(institution).authorizeInstitution(stranger.address, "Rogue Institute")
      ).to.be.reverted;
    });

    it("rejects double authorization of the same institution", async function () {
      const { certiChain, institution } = await loadFixture(deployFixture);
      await expect(certiChain.authorizeInstitution(institution.address, "Again")).to.be.reverted;
    });
  });

  describe("Certificate issuance", function () {
    it("issues a certificate and stores the hash, issuer and metadata URI", async function () {
      const { certiChain, institution } = await loadFixture(deployFixture);
      await expect(certiChain.connect(institution).issueCertificate(CERT_ID, HASH_A, METADATA_URI))
        .to.emit(certiChain, "CertificateIssued")
        .withArgs(CERT_ID, HASH_A, institution.address, (v) => v > 0n, METADATA_URI);

      const cert = await certiChain.getCertificate(CERT_ID);
      expect(cert.certId).to.equal(CERT_ID);
      expect(cert.certHash).to.equal(HASH_A);
      expect(cert.issuer).to.equal(institution.address);
      expect(cert.revoked).to.equal(false);
      expect(cert.metadataURI).to.equal(METADATA_URI);
      expect(cert.issuedAt).to.be.greaterThan(0n);

      expect(await certiChain.certificateExists(CERT_ID)).to.equal(true);
      expect(await certiChain.hashOf(CERT_ID)).to.equal(HASH_A);
      expect(await certiChain.getCertificateIdByHash(HASH_A)).to.equal(CERT_ID);
      expect(await certiChain.totalCertificates()).to.equal(1n);
    });

    it("rejects issuance from an unauthorized wallet", async function () {
      const { certiChain, stranger } = await loadFixture(deployFixture);
      await expect(
        certiChain.connect(stranger).issueCertificate(CERT_ID, HASH_A, METADATA_URI)
      ).to.be.revertedWithCustomError(certiChain, "NotAuthorized");
      expect(await certiChain.totalCertificates()).to.equal(0n);
    });

    it("rejects issuance after an institution is deauthorized", async function () {
      const { certiChain, institution } = await loadFixture(deployFixture);
      await (await certiChain.deauthorizeInstitution(institution.address)).wait();
      await expect(
        certiChain.connect(institution).issueCertificate(CERT_ID, HASH_A, METADATA_URI)
      ).to.be.revertedWithCustomError(certiChain, "NotAuthorized");
    });

    it("rejects a duplicate certificate ID", async function () {
      const { certiChain, institution } = await loadFixture(deployFixture);
      await (await certiChain.connect(institution).issueCertificate(CERT_ID, HASH_A, METADATA_URI)).wait();
      await expect(
        certiChain.connect(institution).issueCertificate(CERT_ID, HASH_B, METADATA_URI)
      ).to.be.revertedWithCustomError(certiChain, "CertificateAlreadyExists").withArgs(CERT_ID);
    });

    it("rejects a duplicate document hash even under a new certificate ID", async function () {
      const { certiChain, institution } = await loadFixture(deployFixture);
      await (await certiChain.connect(institution).issueCertificate(CERT_ID, HASH_A, METADATA_URI)).wait();
      await expect(
        certiChain.connect(institution).issueCertificate(CERT_ID_2, HASH_A, "certichain://dup")
      ).to.be.revertedWithCustomError(certiChain, "DuplicateHash");
    });

    it("rejects empty certificate IDs and zero hashes", async function () {
      const { certiChain, institution } = await loadFixture(deployFixture);
      await expect(
        certiChain.connect(institution).issueCertificate("", HASH_A, "")
      ).to.be.revertedWithCustomError(certiChain, "InvalidCertificateId");
      await expect(
        certiChain.connect(institution).issueCertificate(CERT_ID, ethers.ZeroHash, "")
      ).to.be.revertedWithCustomError(certiChain, "InvalidHash");
    });

    it("allows several authorized institutions to issue concurrently", async function () {
      const { certiChain, institution, otherInstitution } = await loadFixture(deployFixture);
      await (await certiChain.connect(institution).issueCertificate(CERT_ID, HASH_A, "")).wait();
      await (await certiChain.connect(otherInstitution).issueCertificate(CERT_ID_2, HASH_B, "")).wait();

      const [first, second] = await certiChain.listCertificateIds(0, 10);
      expect(first).to.equal(CERT_ID);
      expect(second).to.equal(CERT_ID_2);
      expect(await certiChain.totalCertificates()).to.equal(2n);

      const cert2 = await certiChain.getCertificate(CERT_ID_2);
      expect(cert2.issuer).to.equal(otherInstitution.address);
    });
  });

  describe("Verification views", function () {
    it("confirms a live certificate hash as valid", async function () {
      const { certiChain, institution } = await loadFixture(deployFixture);
      await (await certiChain.connect(institution).issueCertificate(CERT_ID, HASH_A, METADATA_URI)).wait();
      const [valid, certId, revoked] = await certiChain.isHashValid(HASH_A);
      expect(valid).to.equal(true);
      expect(certId).to.equal(CERT_ID);
      expect(revoked).to.equal(false);
    });

    it("returns not-valid for an unknown hash", async function () {
      const { certiChain } = await loadFixture(deployFixture);
      const [valid, certId, revoked] = await certiChain.isHashValid(HASH_B);
      expect(valid).to.equal(false);
      expect(certId).to.equal("");
      expect(revoked).to.equal(false);
    });

    it("reverts when reading an unknown certificate", async function () {
      const { certiChain } = await loadFixture(deployFixture);
      await expect(certiChain.getCertificate("CC-UNKNOWN")).to.be.revertedWithCustomError(
        certiChain,
        "CertificateNotFound"
      );
      expect(await certiChain.certificateExists("CC-UNKNOWN")).to.equal(false);
    });

    it("paginates certificate IDs", async function () {
      const { certiChain, institution } = await loadFixture(deployFixture);
      await (await certiChain.connect(institution).issueCertificate(CERT_ID, HASH_A, "")).wait();
      await (await certiChain.connect(institution).issueCertificate(CERT_ID_2, HASH_B, "")).wait();
      await (await certiChain.connect(institution).issueCertificate("CC-2026-000003", HASH_C, "")).wait();

      const page = await certiChain.listCertificateIds(1, 2);
      expect(page.length).to.equal(2);
      expect(page[0]).to.equal(CERT_ID_2);
      expect(page[1]).to.equal("CC-2026-000003");
      expect((await certiChain.listCertificateIds(99, 5)).length).to.equal(0);
    });
  });

  describe("Revocation", function () {
    it("lets the issuing institution revoke and emits an event", async function () {
      const { certiChain, institution } = await loadFixture(deployFixture);
      await (await certiChain.connect(institution).issueCertificate(CERT_ID, HASH_A, METADATA_URI)).wait();

      await expect(certiChain.connect(institution).revokeCertificate(CERT_ID, "Issued in error"))
        .to.emit(certiChain, "CertificateRevoked");

      const cert = await certiChain.getCertificate(CERT_ID);
      expect(cert.revoked).to.equal(true);
      expect(cert.revokedAt).to.be.greaterThan(0n);

      const [valid, certId, revoked] = await certiChain.isHashValid(HASH_A);
      expect(valid).to.equal(false);
      expect(certId).to.equal(CERT_ID);
      expect(revoked).to.equal(true);
    });

    it("lets the contract owner revoke any certificate", async function () {
      const { certiChain, owner, institution } = await loadFixture(deployFixture);
      await (await certiChain.connect(institution).issueCertificate(CERT_ID, HASH_A, "")).wait();
      await expect(certiChain.connect(owner).revokeCertificate(CERT_ID, "Fraud")).to.emit(
        certiChain,
        "CertificateRevoked"
      );
    });

    it("rejects revocation by another institution or a stranger", async function () {
      const { certiChain, institution, otherInstitution, stranger } = await loadFixture(deployFixture);
      await (await certiChain.connect(institution).issueCertificate(CERT_ID, HASH_A, "")).wait();
      await expect(
        certiChain.connect(otherInstitution).revokeCertificate(CERT_ID, "Not mine")
      ).to.be.revertedWithCustomError(certiChain, "NotCertificateIssuer");
      await expect(
        certiChain.connect(stranger).revokeCertificate(CERT_ID, "Not mine")
      ).to.be.revertedWithCustomError(certiChain, "NotCertificateIssuer");
    });

    it("rejects revoking an unknown certificate and double revocation", async function () {
      const { certiChain, institution } = await loadFixture(deployFixture);
      await expect(
        certiChain.connect(institution).revokeCertificate("CC-UNKNOWN", "Nope")
      ).to.be.revertedWithCustomError(certiChain, "CertificateNotFound");

      await (await certiChain.connect(institution).issueCertificate(CERT_ID, HASH_A, "")).wait();
      await (await certiChain.connect(institution).revokeCertificate(CERT_ID, "First")).wait();
      await expect(
        certiChain.connect(institution).revokeCertificate(CERT_ID, "Second")
      ).to.be.revertedWithCustomError(certiChain, "AlreadyRevoked");
    });

    it("prevents re-registering a revoked certificate hash under a new ID", async function () {
      const { certiChain, institution } = await loadFixture(deployFixture);
      await (await certiChain.connect(institution).issueCertificate(CERT_ID, HASH_A, "")).wait();
      await (await certiChain.connect(institution).revokeCertificate(CERT_ID, "Invalid")).wait();
      await expect(
        certiChain.connect(institution).issueCertificate(CERT_ID_2, HASH_A, "")
      ).to.be.revertedWithCustomError(certiChain, "DuplicateHash");
    });
  });

  describe("Privacy of on-chain data", function () {
    it("stores only a certificate ID, hash, issuer and metadata URI - no PDF or student data", async function () {
      const { certiChain, institution } = await loadFixture(deployFixture);
      await (await certiChain.connect(institution).issueCertificate(CERT_ID, HASH_A, METADATA_URI)).wait();
      const cert = await certiChain.getCertificate(CERT_ID);
      // The struct has no field for a student name, PDF bytes or personal identifier:
      // only seven scalar fields are returned by the public getter.
      expect(cert.toArray().length).to.equal(7);
      expect(JSON.stringify(cert.map ? cert.map(String) : cert)).to.not.include("student");
    });
  });
});
