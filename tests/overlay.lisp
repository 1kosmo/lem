(defpackage :lem-tests/overlay
  (:use :cl :rove :lem)
  (:import-from :lem-fake-interface
                :with-fake-interface)
  (:import-from :lem-tests/utilities
                :make-text-buffer
                :lines))
(in-package :lem-tests/overlay)

(defun point-count (buffer)
  ;; Internal: no exported function tells which points a buffer keeps.
  (length (lem/buffer/internal::buffer-points buffer)))

(deftest selecting-text-leaves-no-points-in-the-buffer
  (with-fake-interface ()
    (with-current-buffers ()
      (let ((buffer (make-text-buffer (lines "abc" "def" "ghi"))))
        (switch-to-buffer buffer)
        (set-current-mark (current-point))
        (let ((before (point-count buffer)))
          (lem-core::save-continue-flags
            (loop :repeat 10
                  :do (call-command 'next-line nil)
                      (redraw-display)
                      (call-command 'previous-line nil)
                      (redraw-display)))
          (ok (buffer-mark-p buffer) "the region is still active")
          (ok (= before (point-count buffer))))))))
