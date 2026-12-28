HAYWIRE — Hero Heap PBR assets
Original gameplay art texture atlas from the existing user-approved HAYWIRE project:
  assets/materials-albedo.webp (compressed fibre tile 0, loose straw tile 1, 512×512 each)
  assets/materials-surface.webp (packed tangent normal X/Y, ambient occlusion and roughness)
No third-party model / image downloads, external runtime requests, or paid assets.
Maps are extracted, RGB color-balanced and processed into separate albedo JPEG,
tangent-space RGB normal PNG (Z reconstructed from X/Y), and packed ORM PNG
(R=ambient occlusion, G=roughness, B=0 metallic).
All 3D bale, crown, twine and strand geometry is original code in heap-babylon.js.

V10 material pass
Existing approved V9 color/normal/ORM tiles remain the source appearance; a deterministic
procedural overlay creates new layered tapered/curved straw stems, visible nodes/split tips,
subtle periodic compressed bands, coherent shade, physical raised height and roughness.
Supersampled at 1024×1024 then filtered to the original 512×512 final size.
Each new stem is drawn into color, actual height gradient, AO contact, and surface finish.
Normals blend a softened source direction field with periodic finite differences of the new
height. AO remains gentle; roughness is matte and stem surfaces are subtly smoother.
ORM RGB: ambient occlusion, perceptual roughness, zero metallic respectively.
No new texture slots or geometry; same GPU texture dimensions and texture count.
Measured seam / mean adjacent pixel contrast ratios: compressed .26, loose .18.
Decoded normal average length error <.0019; minimum tangent Z .553.
New raised strand coverage: compressed 22.36%, loose 19.95% of tile.
Texture URLs include revision 10 to avoid old cached maps.
