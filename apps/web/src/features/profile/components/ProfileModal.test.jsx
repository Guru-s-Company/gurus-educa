import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ProfileModal from "./ProfileModal";

const mockProfileService = vi.hoisted(() => ({
  getMyProfile: vi.fn(),
  updateMyProfile: vi.fn(),
  createAvatarUploadUrl: vi.fn(),
  confirmAvatarUpload: vi.fn(),
  deleteAvatar: vi.fn(),
  createBannerUploadUrl: vi.fn(),
  confirmBannerUpload: vi.fn(),
  deleteBanner: vi.fn(),
}));

vi.mock("../../../app/providers/AuthContext", () => ({
  useAuth: () => ({ accessToken: "token", updateUser: vi.fn() }),
}));

vi.mock("../services/profileService", () => ({
  profileService: mockProfileService,
}));

const profile = {
  id: 1,
  name: "Ana Exemplo",
  email: "ana@example.com",
  phone: "11999999999",
  education: "GRADUACAO",
  avatar: null,
  banner: "https://example.com/banner.jpg",
  roles: ["STUDENT"],
  isActive: true,
};

describe("ProfileModal image selection", () => {
  let originalCreateObjectURL;
  let originalRevokeObjectURL;

  beforeEach(() => {
    originalCreateObjectURL = URL.createObjectURL;
    originalRevokeObjectURL = URL.revokeObjectURL;
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:pending-image"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn(),
    });
    mockProfileService.getMyProfile.mockResolvedValue({ profile });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    if (originalCreateObjectURL) {
      Object.defineProperty(URL, "createObjectURL", { configurable: true, value: originalCreateObjectURL });
    } else {
      delete URL.createObjectURL;
    }
    if (originalRevokeObjectURL) {
      Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: originalRevokeObjectURL });
    } else {
      delete URL.revokeObjectURL;
    }
  });

  it("shows a banner preview and waits for confirmation before uploading", async () => {
    render(<ProfileModal onClose={vi.fn()} />);
    await screen.findByText("Personalização do perfil");

    const bannerInput = document.body.querySelector(
      'input[type="file"][accept="image/jpeg,image/png,image/webp"]',
    );
    fireEvent.change(bannerInput, {
      target: { files: [new File(["image"], "banner.png", { type: "image/png" })] },
    });

    const preview = await screen.findByRole("img", { name: "Prévia do novo banner" });
    expect(preview).toHaveAttribute("src", "blob:pending-image");
    expect(screen.getByRole("button", { name: "Salvar banner" })).toBeInTheDocument();
    expect(mockProfileService.createBannerUploadUrl).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => {
      expect(screen.queryByRole("img", { name: "Prévia do novo banner" })).not.toBeInTheDocument();
    });
    expect(screen.getByRole("img", { name: "Banner atual" })).toHaveAttribute(
      "src",
      profile.banner,
    );
  });

  it("prevents closing the profile modal while an image is uploading", async () => {
    mockProfileService.createBannerUploadUrl.mockImplementation(
      () => new Promise(() => {}),
    );
    const onClose = vi.fn();
    render(<ProfileModal onClose={onClose} />);
    await screen.findByText("Personalização do perfil");

    const bannerInput = document.body.querySelector(
      'input[type="file"][accept="image/jpeg,image/png,image/webp"]',
    );
    fireEvent.change(bannerInput, {
      target: { files: [new File(["image"], "banner.png", { type: "image/png" })] },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Salvar banner" }));
    await screen.findByText("Enviando imagem...");

    const closeButton = screen.getByRole("button", { name: "Fechar perfil" });
    expect(closeButton).toBeDisabled();
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.mouseDown(document.body.querySelector(".profile-modal__backdrop"));

    expect(onClose).not.toHaveBeenCalled();
  });
});
